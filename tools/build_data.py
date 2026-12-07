"""국민안전24 한파쉼터 원자료(raw/*.json)를 웹앱용 data/shelters.json으로 정리한다.
사용법: python tools/build_data.py <raw 폴더> <기준일시 문자열>
- 담당자 개인 이름은 제외하고, 기관 부서명과 대표 전화만 남긴다.
- 행정동 이름은 관련부서명, 시설명, 주소 괄호 표기에서 다수결로 정한다.
"""
import json, glob, re, sys, collections, csv, os

raw_dir, snapshot = sys.argv[1], sys.argv[2]
GU = {'27110':'중구','27140':'동구','27170':'서구','27200':'남구','27230':'북구',
      '27260':'수성구','27290':'달서구','27710':'달성군','27720':'군위군'}
TYPE = {'001':'공공시설','003':'경로당','004':'은행·편의점 등'}

rows = []
for f in sorted(glob.glob(os.path.join(raw_dir, '*.json'))):
    rows += json.load(open(f, encoding='utf-8'))['mapList']

DONG = r'[가-힣0-9.,]+?(?:동|읍|면)'
def clean_dept(s):
    if not s: return None
    s = re.sub(r'^대구광역시\s+', '', s.strip())
    s = re.sub(r'^\S+[구군]\s+', '', s)
    return s if re.fullmatch(DONG, s) else None

votes = collections.defaultdict(collections.Counter)
for r in rows:
    n = clean_dept(r.get('relateDeptNm'))
    if n: votes[r['hdongCd']][n] += 3
    m = re.match(r'^(?:\(.*?\))?(' + DONG + r')\s*(?:행정복지센터|주민센터)', r['rstrNm'] or '')
    if m: votes[r['hdongCd']][m.group(1)] += 5
    m = re.search(r'\((' + DONG + r')\s*행정복지센터\)', r.get('rnDtlAdres') or '')
    if m: votes[r['hdongCd']][m.group(1)] += 5
dong_name = {c: v.most_common(1)[0][0] for c, v in votes.items()}

def hhmm(s):
    return f'{s[:2]}:{s[2:]}' if s and re.fullmatch(r'\d{4}', s) else None

def tel(s, gu):
    # 지역번호가 빠진 번호는 구군의 지역번호를 붙인다 (군위군 054, 그 외 대구 053)
    if not s: return None
    d = re.sub(r'[^0-9]', '', s)
    if not d: return None
    if not d.startswith('0'):
        d = ('054' if gu == '군위군' else '053') + d
    if len(d) == 10: return f'{d[:3]}-{d[3:6]}-{d[6:]}'
    if len(d) == 11: return f'{d[:3]}-{d[3:7]}-{d[7:]}'
    return s.strip()

def spaces(s):
    return re.sub(r'\s+', ' ', s or '').strip()

out = []
for r in rows:
    gu = GU.get(r['arcd'][:5], '')
    days = r.get('bassOperDay') or r.get('etOperDay')
    phone, dept = r.get('relateChrgTelno'), r.get('relateDeptNm')
    if not phone:
        phone, dept = r.get('dstrChrgTelno'), r.get('dstrDeptNm')
    dept = re.sub(r'^대구광역시\s+\S+[구군]\s+', '', dept or '').strip() or None
    out.append({
        'id': str(r['rstrFcltyNo']),
        'name': spaces(r['rstrNm']),
        'gu': gu,
        'dong': dong_name.get(r['hdongCd']),
        'type': TYPE.get(r['fcltyTy'], '기타'),
        'addr': spaces(r.get('rnDtlAdres') or r.get('adres')),
        'lat': r['la'], 'lng': r['lo'],
        'days': [d.strip() for d in days.split(',')] if days else None,
        'open': hhmm(r.get('wkdayOperBeginTime')),
        'close': hhmm(r.get('wkdayOperEndTime')),
        'cap': r.get('usePsblNmpr'),
        'phone': tel(phone, gu), 'dept': dept,
        'phone2': tel(r.get('dstrChrgTelno'), gu), 'dept2': r.get('dstrDeptNm'),
        'night': r.get('chckMatterNightOpnAt'),
        'weekend': r.get('chckMatterWkendHdayOpnAt'),
    })
out.sort(key=lambda x: (x['gu'], x['dong'] or '힣', x['name']))
os.makedirs('data', exist_ok=True)
json.dump({'snapshot': snapshot,
           'source': '국민안전24(행정안전부) 생활안전지도 시설정보 - 한파쉼터',
           'sourceUrl': 'https://www.safekorea.go.kr/safekorea-kor/flsm/flsm/facilitiesSafteyMap.do?menuSn=2',
           'count': len(out), 'shelters': out},
          open('data/shelters.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# 현장 점검용 원자료 표 (팀 검증용, 담당자 이름 제외)
audit_cols = ['rstrFcltyNo','rstrNm','fcltyTy','rnDtlAdres','la','lo','bassOperDay','wkdayOperBeginTime',
              'wkdayOperEndTime','usePsblNmpr','ar','chckMatterSgnbrdAsnAt','chckMatterHeaterPosesAt',
              'chckMatterNightOpnAt','chckMatterWkendHdayOpnAt','relateDeptNm','relateChrgTelno','modfTime']
with open('data/audit_raw.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f); w.writerow(['구군','행정동'] + audit_cols)
    for r in rows:
        w.writerow([GU.get(r['arcd'][:5], ''), dong_name.get(r['hdongCd'], '')] + [r.get(c) for c in audit_cols])
print('shelters', len(out), 'unnamed dong', sum(1 for x in out if not x['dong']))
