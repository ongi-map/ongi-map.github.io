/* 온기 지도 — 화면 문구 번역
 * ko: 원문 / en·vi·zh: AI 번역 초안 (원어민 검수 전, 2026-12-17)
 * 쉼터 이름·주소는 번역하지 않는다 (현장 간판·택시·지도 검색과 맞춰야 하므로 한국어 원문 유지).
 * 함수형 문구는 숫자·이름을 받아 문장을 만든다.
 */
'use strict';

const LANGS = [
  { code: 'ko', native: '한국어', bcp: 'ko-KR' },
  { code: 'en', native: 'English', bcp: 'en-US' },
  { code: 'vi', native: 'Tiếng Việt', bcp: 'vi-VN' },
  { code: 'zh', native: '中文', bcp: 'zh-CN' },
];

/* 검수 상태: 원어민 검수 후 reviewed 로 바꾸고 reviewer·date 를 적는다 */
const REVIEW = {
  en: { reviewed: false, reviewer: '', date: '' },
  vi: { reviewed: false, reviewer: '', date: '' },
  zh: { reviewed: false, reviewer: '', date: '' },
};

/* 구·군 공식 영문·중문 표기 */
const GU_NAME = {
  en: { 중구: 'Jung-gu', 동구: 'Dong-gu', 서구: 'Seo-gu', 남구: 'Nam-gu', 북구: 'Buk-gu', 수성구: 'Suseong-gu', 달서구: 'Dalseo-gu', 달성군: 'Dalseong-gun', 군위군: 'Gunwi-gun' },
  zh: { 중구: '中区', 동구: '东区', 서구: '西区', 남구: '南区', 북구: '北区', 수성구: '寿城区', 달서구: '达西区', 달성군: '达城郡', 군위군: '军威郡' },
};
GU_NAME.vi = GU_NAME.en;

const DAYS = {
  ko: { 월: '월', 화: '화', 수: '수', 목: '목', 금: '금', 토: '토', 일: '일' },
  en: { 월: 'Mon', 화: 'Tue', 수: 'Wed', 목: 'Thu', 금: 'Fri', 토: 'Sat', 일: 'Sun' },
  vi: { 월: 'T2', 화: 'T3', 수: 'T4', 목: 'T5', 금: 'T6', 토: 'T7', 일: 'CN' },
  zh: { 월: '周一', 화: '周二', 수: '周三', 목: '周四', 금: '周五', 토: '周六', 일: '周日' },
};

const I18N = {
  ko: {
    title: '온기 지도 · 대구 한파쉼터 안내',
    skip: '검색 결과로 바로 가기',
    brand: '온기 지도', brand_sub: '대구 한파쉼터 안내',
    lang_label: '언어',
    settings_btn: '글자·화면', settings_label: '글자 크기와 화면 설정',
    size_title: '글자 크기', size_1: '보통', size_2: '크게', size_3: '아주 크게',
    theme_title: '화면', theme_group: '화면 색', theme_light: '밝게', theme_dark: '어둡게', theme_contrast: '선명하게', theme_auto: '기기 설정',
    install_title: '휴대폰에 설치', install_btn: '홈 화면에 추가하기',
    alert_label: '긴급 안내',
    alert119: '몸이 많이 차갑고 정신이 흐리거나 말이 어눌하면 바로 <a href="tel:119">119</a>에 전화하세요.',
    alert1345: '',
    mt_notice: '',
    finder_title: '쉼터 찾기',
    locate_btn: '내 주변 쉼터 찾기',
    locate_hint: '버튼을 누르면 지금 있는 곳에서 가까운 순서로 보여드려요.',
    or_text: '또는 동네를 골라 찾기',
    gu_label: '구·군', dong_label: '읍·면·동',
    q_label: '이름이나 주소로 찾기', q_ph: '예: 화원, 경로당, 행정복지센터',
    types_legend: '쉼터 종류',
    open_now: '지금 문 연 곳만 보기 <small>(운영시간이 등록된 곳만 해당)</small>',
    results_title: '쉼터 목록', tabs_label: '보기 방식', tab_list: '목록으로 보기', tab_map: '지도로 보기',
    map_label: '쉼터 지도', map_hint: '지도의 점을 누르면 쉼터 이름과 전화번호가 나와요.',
    print_title: '종이 안내문 만들기',
    print_desc: '지금 고른 구·군과 읍·면·동의 쉼터를 큰 글씨 표로 인쇄합니다. 경로당이나 게시판에 붙일 때 쓰세요.',
    print_btn: '안내문 인쇄하기',
    about_title: '이 안내에 대해',
    about_src_q: '정보는 어디에서 왔나요?',
    about_src_note: "운영시간이 등록되지 않은 쉼터는 '운영시간 정보 없음'으로 표시합니다. 공휴일 운영은 다를 수 있으니 가기 전에 전화로 확인하세요.",
    about_verify_q: "'학생 현장 확인' 표시는 무엇인가요?",
    about_verify_a: '포산고등학교 학생들이 직접 쉼터를 찾아가 안내판, 개방 여부, 실내 온도 등을 확인한 결과입니다. 확인한 날짜를 함께 적습니다. 표시가 없는 곳은 아직 확인하지 않은 곳입니다.',
    about_wrong_q: '정보가 실제와 다르면 어떻게 하나요?',
    about_wrong_a: '쉼터가 닫혀 있거나 안내가 틀리면 <a href="https://www.safetyreport.go.kr" target="_blank" rel="noopener">안전신문고</a>(앱 또는 누리집)로 신고할 수 있습니다. 쉼터 안에 붙은 담당자 연락처로 전화해도 됩니다.',
    foot_made: '포산고등학교 지식나래포럼 사후 실천 활동으로 만든 안내입니다.',
    type_공공시설: '공공시설', type_경로당: '경로당', 'type_은행·편의점 등': '은행·편의점 등',
    st_unknown: '운영시간 정보 없음', st_unknown_hours: '등록된 운영시간이 없어요. 가기 전에 전화로 물어보세요.',
    st_closed_today: '오늘은 쉬는 날', st_open: '지금 운영 중', st_closed_now: '지금은 운영시간이 아니에요',
    days_weekday: '평일(월~금)', days_every: '매일', days_join: '·', days_suffix: '요일',
    dist: (d) => `여기서 ${d}`, dist_walk: (d, m) => `여기서 ${d} · 걸어서 약 ${m}분`,
    ex_weekend_y: '주말·공휴일에도 연다고 등록됨', ex_weekend_n: '주말·공휴일은 쉰다고 등록됨', ex_night_y: '야간에도 연다고 등록됨',
    verify_badge: (d) => `학생 현장 확인 ${d}`, verify_note: '현장 확인 메모: ',
    lbl_addr: '주소', lbl_hours: '운영', lbl_contact: '문의', lbl_cap: '정원', cap: (n) => `${n}명`,
    btn_call: '전화하기', btn_route: '길찾기', btn_speak: '소리로 듣기', btn_map: '지도 보기', btn_show: '한국어로 보여주기',
    where_near: '내 위치에서 가까운 순', where_all: '대구 전체', count: (w, n) => `${w} · ${n}곳`,
    empty_title: '조건에 맞는 쉼터가 없어요.', empty_body: "쉼터 종류를 더 고르거나, '지금 문 연 곳만 보기'를 꺼 보세요.",
    more: (n) => `더 보기 (남은 쉼터 ${n}곳)`,
    gu_all: '대구 전체', dong_all: '전체', techno: '현풍·유가 (테크노폴리스)',
    senior_note: '',
    pop_call: '전화', my_loc: '내 위치',
    loc_none: '이 기기에서는 위치를 쓸 수 없어요. 아래에서 동네를 골라 주세요.',
    loc_wait: '위치를 찾고 있어요. 위치 사용을 묻는 창이 뜨면 "허용"을 눌러 주세요.',
    loc_ok: '지금 있는 곳에서 가까운 순서로 보여드려요.', loc_clear: '위치 지우기',
    loc_fail: '위치를 찾지 못했어요. 아래에서 구·군과 동네를 골라 주세요.',
    sp_addr: '주소, ', sp_hours: (h) => `운영시간, ${h.replace('~', '부터 ')}까지`, sp_unknown: '운영시간이 등록되어 있지 않아요. 가기 전에 전화로 물어보세요',
    sp_phone: '문의 전화, ', sp_intro: '',
    print_heading: (a) => `${a} 한파쉼터 안내`,
    print_sub: '추운 날에는 가까운 한파쉼터에서 몸을 녹이세요. 가기 전에 전화로 문이 열려 있는지 물어보면 좋습니다.',
    th_name: '쉼터 이름', th_addr: '주소', th_hours: '운영시간', th_tel: '문의 전화',
    print_more: (n) => `이 밖에도 ${n}곳이 더 있습니다. 읍·면·동을 골라 다시 인쇄하세요.`,
    print_119: '몸이 많이 차갑고 정신이 흐리거나 말이 어눌하면 바로 119에 전화하세요.',
    print_call: '전화로 확인', near_area: '내 주변', print_mobile: '휴대폰으로 보기',
    src_basis: (snap, n) => `${snap} 기준, ${n}곳.`, src_link: '원래 자료 보기', src_prefix: '자료: ',
    load_fail_t: '쉼터 정보를 불러오지 못했어요.', load_fail_b: '인터넷 연결을 확인하고 다시 열어 주세요.',
    show_title: '이 화면을 한국 사람에게 보여 주세요', show_close: '닫기', reads_as: '읽는 법',
  },

  en: {
    title: 'Ongi Map · Cold Weather Shelters in Daegu',
    skip: 'Skip to results',
    brand: 'Ongi Map', brand_sub: 'Cold weather shelters in Daegu',
    lang_label: 'Language',
    settings_btn: 'Text & display', settings_label: 'Text size and display settings',
    size_title: 'Text size', size_1: 'Normal', size_2: 'Large', size_3: 'Extra large',
    theme_title: 'Display', theme_group: 'Display colors', theme_light: 'Light', theme_dark: 'Dark', theme_contrast: 'High contrast', theme_auto: 'Device setting',
    install_title: 'Install on your phone', install_btn: 'Add to home screen',
    alert_label: 'Emergency',
    alert119: 'If someone is very cold, confused or has slurred speech, call <a href="tel:119">119</a> right away.',
    alert1345: 'Help in your language: Immigration Contact Center <a href="tel:1345">1345</a> (weekdays 9:00–22:00; after 18:00 only Korean, English and Chinese).',
    mt_notice: 'This English text was translated with AI and has not yet been checked by a native speaker. Shelter names and addresses are kept in Korean so you can match signs and show them to people.',
    finder_title: 'Find a shelter',
    locate_btn: 'Find shelters near me',
    locate_hint: 'Press the button to see the closest shelters first.',
    or_text: 'Or choose an area',
    gu_label: 'District', dong_label: 'Town / neighborhood',
    q_label: 'Search by name or address (Korean)', q_ph: 'e.g. 현풍, 행정복지센터',
    types_legend: 'Shelter type',
    open_now: 'Show only shelters open now <small>(only those with registered hours)</small>',
    results_title: 'Shelters', tabs_label: 'View', tab_list: 'List', tab_map: 'Map',
    map_label: 'Shelter map', map_hint: 'Tap a dot on the map to see the shelter name and phone number.',
    print_title: 'Print a paper notice',
    print_desc: 'Prints the shelters in the selected area as a large-print table, in Korean and English.',
    print_btn: 'Print notice',
    about_title: 'About this guide',
    about_src_q: 'Where does the information come from?',
    about_src_note: 'Shelters without registered hours are marked "No hours listed". Holiday hours may differ, so please call before you go.',
    about_verify_q: 'What does "Checked by students" mean?',
    about_verify_a: 'Students of Posan High School visited the shelter and checked the sign, whether it was open, and the indoor temperature. The date of the visit is shown. Shelters without this mark have not been checked yet.',
    about_wrong_q: 'What if the information is wrong?',
    about_wrong_a: 'If a shelter is closed or the information is wrong, you can report it on <a href="https://www.safetyreport.go.kr" target="_blank" rel="noopener">Safety Report (안전신문고)</a>, or call the contact number posted inside the shelter.',
    foot_made: 'Made by Posan High School students as a follow-up action of the Posan Knowledge Wings Forum.',
    type_공공시설: 'Public facility', type_경로당: 'Senior center', 'type_은행·편의점 등': 'Bank / store',
    st_unknown: 'No hours listed', st_unknown_hours: 'No opening hours are registered. Please call before you go.',
    st_closed_today: 'Closed today', st_open: 'Open now', st_closed_now: 'Closed at this hour',
    days_weekday: 'Weekdays (Mon–Fri)', days_every: 'Every day', days_join: ', ', days_suffix: '',
    dist: (d) => `${d} from here`, dist_walk: (d, m) => `${d} from here · about ${m} min walk`,
    ex_weekend_y: 'Registered as open on weekends and holidays', ex_weekend_n: 'Registered as closed on weekends and holidays', ex_night_y: 'Registered as open at night',
    verify_badge: (d) => `Checked by students ${d}`, verify_note: 'On-site note (Korean): ',
    lbl_addr: 'Address', lbl_hours: 'Hours', lbl_contact: 'Phone', lbl_cap: 'Capacity', cap: (n) => `${n} people`,
    btn_call: 'Call', btn_route: 'Directions', btn_speak: 'Listen', btn_map: 'Map', btn_show: 'Show in Korean',
    where_near: 'Closest to you', where_all: 'All of Daegu', count: (w, n) => `${w} · ${n} shelters`,
    empty_title: 'No shelters match.', empty_body: 'Select more shelter types, or turn off "open now".',
    more: (n) => `Show more (${n} left)`,
    gu_all: 'All of Daegu', dong_all: 'All', techno: '현풍·유가 Hyeonpung·Yuga (Technopolis)',
    senior_note: 'Senior centers (경로당) are mainly used by older residents. Please ask staff or call before using one.',
    pop_call: 'Call', my_loc: 'You are here',
    loc_none: 'Location is not available on this device. Please choose an area below.',
    loc_wait: 'Finding your location. If asked, tap "Allow".',
    loc_ok: 'Showing the closest shelters first.', loc_clear: 'Clear location',
    loc_fail: 'Could not find your location. Please choose an area below.',
    sp_addr: '', sp_hours: (h) => `Hours: ${h.replace('~', ' to ')}`, sp_unknown: 'No opening hours are registered. Please call before you go',
    sp_phone: 'Phone number: ', sp_intro: 'Shelter name and address are shown in Korean on the screen',
    print_heading: (a) => `Cold weather shelters: ${a}`,
    print_sub: 'On cold days, warm up at a nearby shelter. Call before you go to check that it is open.',
    th_name: 'Name', th_addr: 'Address', th_hours: 'Hours', th_tel: 'Phone',
    print_more: (n) => `${n} more shelters are not listed. Choose a smaller area and print again.`,
    print_119: 'If someone is very cold, confused or has slurred speech, call 119 right away. Help in your language: 1345.',
    print_call: 'Call to check', near_area: 'Near you', print_mobile: 'On your phone',
    src_basis: (snap, n) => `as of ${snap}, ${n} shelters.`, src_link: 'View original data', src_prefix: 'Data: ',
    load_fail_t: 'Could not load shelter information.', load_fail_b: 'Check your internet connection and open the page again.',
    show_title: 'Show this screen to a Korean speaker', show_close: 'Close', reads_as: 'Reads as',
  },

  vi: {
    title: 'Ongi Map · Điểm tránh rét ở Daegu',
    skip: 'Đi đến kết quả',
    brand: 'Ongi Map', brand_sub: 'Điểm tránh rét ở Daegu',
    lang_label: 'Ngôn ngữ',
    settings_btn: 'Chữ & màn hình', settings_label: 'Cỡ chữ và cài đặt màn hình',
    size_title: 'Cỡ chữ', size_1: 'Thường', size_2: 'Lớn', size_3: 'Rất lớn',
    theme_title: 'Màn hình', theme_group: 'Màu màn hình', theme_light: 'Sáng', theme_dark: 'Tối', theme_contrast: 'Tương phản cao', theme_auto: 'Theo thiết bị',
    install_title: 'Cài trên điện thoại', install_btn: 'Thêm vào màn hình chính',
    alert_label: 'Khẩn cấp',
    alert119: 'Nếu ai đó bị lạnh nhiều, lú lẫn hoặc nói ngọng, hãy gọi ngay <a href="tel:119">119</a>.',
    alert1345: 'Hỗ trợ bằng tiếng Việt: Trung tâm hỗ trợ người nước ngoài <a href="tel:1345">1345</a> (ngày thường 9:00–22:00; sau 18:00 chỉ có tiếng Hàn, Anh, Trung).',
    mt_notice: 'Bản tiếng Việt này được dịch bằng AI và chưa được người bản ngữ kiểm tra. Tên và địa chỉ điểm tránh rét được giữ bằng tiếng Hàn để bạn đối chiếu với biển hiệu và đưa cho người khác xem.',
    finder_title: 'Tìm điểm tránh rét',
    locate_btn: 'Tìm điểm tránh rét gần tôi',
    locate_hint: 'Nhấn nút để xem các điểm gần nhất trước.',
    or_text: 'Hoặc chọn khu vực',
    gu_label: 'Quận / huyện', dong_label: 'Thị trấn / phường',
    q_label: 'Tìm theo tên hoặc địa chỉ (tiếng Hàn)', q_ph: 'ví dụ: 현풍, 행정복지센터',
    types_legend: 'Loại điểm tránh rét',
    open_now: 'Chỉ hiện nơi đang mở cửa <small>(chỉ nơi có đăng ký giờ mở cửa)</small>',
    results_title: 'Danh sách', tabs_label: 'Cách xem', tab_list: 'Danh sách', tab_map: 'Bản đồ',
    map_label: 'Bản đồ điểm tránh rét', map_hint: 'Chạm vào chấm trên bản đồ để xem tên và số điện thoại.',
    print_title: 'In tờ thông báo',
    print_desc: 'In các điểm tránh rét trong khu vực đã chọn thành bảng chữ lớn, bằng tiếng Hàn và tiếng Việt.',
    print_btn: 'In thông báo',
    about_title: 'Về hướng dẫn này',
    about_src_q: 'Thông tin lấy từ đâu?',
    about_src_note: 'Nơi chưa đăng ký giờ mở cửa được ghi là "Chưa có giờ mở cửa". Ngày lễ có thể khác, hãy gọi điện trước khi đến.',
    about_verify_q: '"Học sinh đã kiểm tra" nghĩa là gì?',
    about_verify_a: 'Học sinh trường THPT Posan đã đến tận nơi kiểm tra biển hiệu, việc mở cửa và nhiệt độ trong phòng. Ngày kiểm tra được ghi kèm. Nơi không có dấu này là chưa được kiểm tra.',
    about_wrong_q: 'Nếu thông tin sai thì làm sao?',
    about_wrong_a: 'Nếu nơi tránh rét đóng cửa hoặc thông tin sai, bạn có thể báo trên <a href="https://www.safetyreport.go.kr" target="_blank" rel="noopener">Safety Report (안전신문고)</a>, hoặc gọi số liên hệ dán bên trong.',
    foot_made: 'Do học sinh trường THPT Posan thực hiện trong hoạt động sau Diễn đàn Tri thức Posan.',
    type_공공시설: 'Cơ quan công cộng', type_경로당: 'Nhà sinh hoạt người cao tuổi', 'type_은행·편의점 등': 'Ngân hàng / cửa hàng',
    st_unknown: 'Chưa có giờ mở cửa', st_unknown_hours: 'Chưa đăng ký giờ mở cửa. Hãy gọi điện trước khi đến.',
    st_closed_today: 'Hôm nay nghỉ', st_open: 'Đang mở cửa', st_closed_now: 'Giờ này đang đóng cửa',
    days_weekday: 'Ngày thường (T2–T6)', days_every: 'Hằng ngày', days_join: ', ', days_suffix: '',
    dist: (d) => `Cách đây ${d}`, dist_walk: (d, m) => `Cách đây ${d} · đi bộ khoảng ${m} phút`,
    ex_weekend_y: 'Đăng ký mở cả cuối tuần và ngày lễ', ex_weekend_n: 'Đăng ký nghỉ cuối tuần và ngày lễ', ex_night_y: 'Đăng ký mở cả ban đêm',
    verify_badge: (d) => `Học sinh đã kiểm tra ${d}`, verify_note: 'Ghi chú tại chỗ (tiếng Hàn): ',
    lbl_addr: 'Địa chỉ', lbl_hours: 'Giờ mở', lbl_contact: 'Điện thoại', lbl_cap: 'Sức chứa', cap: (n) => `${n} người`,
    btn_call: 'Gọi điện', btn_route: 'Chỉ đường', btn_speak: 'Nghe', btn_map: 'Bản đồ', btn_show: 'Hiện tiếng Hàn',
    where_near: 'Gần bạn nhất', where_all: 'Toàn Daegu', count: (w, n) => `${w} · ${n} nơi`,
    empty_title: 'Không có nơi nào phù hợp.', empty_body: 'Hãy chọn thêm loại điểm tránh rét hoặc tắt "đang mở cửa".',
    more: (n) => `Xem thêm (còn ${n} nơi)`,
    gu_all: 'Toàn Daegu', dong_all: 'Tất cả', techno: '현풍·유가 Hyeonpung·Yuga (Technopolis)',
    senior_note: 'Nhà sinh hoạt người cao tuổi (경로당) chủ yếu dành cho người lớn tuổi. Hãy hỏi nhân viên hoặc gọi điện trước khi sử dụng.',
    pop_call: 'Gọi', my_loc: 'Bạn ở đây',
    loc_none: 'Thiết bị này không dùng được vị trí. Hãy chọn khu vực bên dưới.',
    loc_wait: 'Đang tìm vị trí. Nếu được hỏi, hãy nhấn "Cho phép".',
    loc_ok: 'Đang hiện các nơi gần nhất trước.', loc_clear: 'Xóa vị trí',
    loc_fail: 'Không tìm được vị trí. Hãy chọn khu vực bên dưới.',
    sp_addr: '', sp_hours: (h) => `Giờ mở cửa: ${h.replace('~', ' đến ')}`, sp_unknown: 'Chưa đăng ký giờ mở cửa. Hãy gọi điện trước khi đến',
    sp_phone: 'Số điện thoại: ', sp_intro: 'Tên và địa chỉ được hiển thị bằng tiếng Hàn trên màn hình',
    print_heading: (a) => `Điểm tránh rét: ${a}`,
    print_sub: 'Ngày lạnh, hãy đến điểm tránh rét gần nhất để sưởi ấm. Gọi điện trước để hỏi có mở cửa không.',
    th_name: 'Tên', th_addr: 'Địa chỉ', th_hours: 'Giờ mở', th_tel: 'Điện thoại',
    print_more: (n) => `Còn ${n} nơi chưa in. Hãy chọn khu vực nhỏ hơn và in lại.`,
    print_119: 'Nếu ai đó bị lạnh nhiều, lú lẫn hoặc nói ngọng, hãy gọi ngay 119. Hỗ trợ tiếng Việt: 1345.',
    print_call: 'Gọi để hỏi', near_area: 'Gần bạn', print_mobile: 'Xem trên điện thoại',
    src_basis: (snap, n) => `cập nhật ${snap}, ${n} nơi.`, src_link: 'Xem dữ liệu gốc', src_prefix: 'Dữ liệu: ',
    load_fail_t: 'Không tải được thông tin.', load_fail_b: 'Hãy kiểm tra kết nối internet rồi mở lại.',
    show_title: 'Hãy đưa màn hình này cho người Hàn Quốc xem', show_close: 'Đóng', reads_as: 'Cách đọc',
  },

  zh: {
    title: 'Ongi Map 温暖地图 · 大邱避寒所',
    skip: '跳到搜索结果',
    brand: '温暖地图', brand_sub: '大邱避寒所指南',
    lang_label: '语言',
    settings_btn: '文字·显示', settings_label: '文字大小与显示设置',
    size_title: '文字大小', size_1: '标准', size_2: '大', size_3: '特大',
    theme_title: '显示', theme_group: '显示颜色', theme_light: '浅色', theme_dark: '深色', theme_contrast: '高对比度', theme_auto: '跟随设备',
    install_title: '安装到手机', install_btn: '添加到主屏幕',
    alert_label: '紧急提示',
    alert119: '如有人身体非常冰冷、意识模糊或说话不清，请立即拨打 <a href="tel:119">119</a>。',
    alert1345: '中文咨询：外国人综合服务中心 <a href="tel:1345">1345</a>（工作日 9:00–22:00；18:00 以后仅提供韩语、英语、中文）。',
    mt_notice: '本中文内容由 AI 翻译，尚未经过母语人士审核。避寒所名称和地址保留韩文，方便您对照招牌并出示给他人。',
    finder_title: '查找避寒所',
    locate_btn: '查找我附近的避寒所',
    locate_hint: '点击按钮，按距离由近到远显示。',
    or_text: '或选择地区',
    gu_label: '区·郡', dong_label: '邑·面·洞',
    q_label: '按名称或地址搜索（韩文）', q_ph: '例：현풍、행정복지센터',
    types_legend: '避寒所类型',
    open_now: '只显示现在开放的地方 <small>（仅限登记了开放时间的地方）</small>',
    results_title: '避寒所列表', tabs_label: '查看方式', tab_list: '列表', tab_map: '地图',
    map_label: '避寒所地图', map_hint: '点击地图上的圆点，可查看名称和电话。',
    print_title: '打印纸质通知',
    print_desc: '将所选地区的避寒所打印成大字表格（韩文和中文对照）。',
    print_btn: '打印通知',
    about_title: '关于本指南',
    about_src_q: '信息从哪里来？',
    about_src_note: '未登记开放时间的避寒所会显示"无开放时间信息"。节假日可能不同，请出发前先打电话确认。',
    about_verify_q: '"学生实地确认"是什么意思？',
    about_verify_a: '浦山高中学生亲自到访，确认了指示牌、是否开放和室内温度，并注明确认日期。没有此标记的地方尚未确认。',
    about_wrong_q: '信息有误怎么办？',
    about_wrong_a: '如果避寒所关闭或信息有误，可通过 <a href="https://www.safetyreport.go.kr" target="_blank" rel="noopener">安全申报 (안전신문고)</a> 举报，或拨打避寒所内张贴的联系电话。',
    foot_made: '由浦山高中学生在浦山知识翅膀论坛后续实践活动中制作。',
    type_공공시설: '公共设施', type_경로당: '老年活动中心', 'type_은행·편의점 등': '银行·便利店等',
    st_unknown: '无开放时间信息', st_unknown_hours: '未登记开放时间，请出发前先打电话确认。',
    st_closed_today: '今天休息', st_open: '现在开放', st_closed_now: '现在不在开放时间',
    days_weekday: '工作日（周一至周五）', days_every: '每天', days_join: '、', days_suffix: '',
    dist: (d) => `距此 ${d}`, dist_walk: (d, m) => `距此 ${d} · 步行约 ${m} 分钟`,
    ex_weekend_y: '登记为周末和节假日也开放', ex_weekend_n: '登记为周末和节假日休息', ex_night_y: '登记为夜间也开放',
    verify_badge: (d) => `学生实地确认 ${d}`, verify_note: '实地记录（韩文）：',
    lbl_addr: '地址', lbl_hours: '开放', lbl_contact: '电话', lbl_cap: '容纳人数', cap: (n) => `${n}人`,
    btn_call: '打电话', btn_route: '导航', btn_speak: '语音朗读', btn_map: '地图', btn_show: '出示韩文',
    where_near: '离您最近', where_all: '大邱全部', count: (w, n) => `${w} · ${n}处`,
    empty_title: '没有符合条件的避寒所。', empty_body: '请多选几种类型，或关闭"现在开放"。',
    more: (n) => `显示更多（还有 ${n} 处）`,
    gu_all: '大邱全部', dong_all: '全部', techno: '현풍·유가 Hyeonpung·Yuga (Technopolis)',
    senior_note: '老年活动中心（경로당）主要供老年居民使用，使用前请先询问工作人员或打电话确认。',
    pop_call: '电话', my_loc: '您的位置',
    loc_none: '此设备无法使用定位，请在下方选择地区。',
    loc_wait: '正在定位。如弹出提示，请点击"允许"。',
    loc_ok: '正在按距离由近到远显示。', loc_clear: '清除位置',
    loc_fail: '无法获取位置，请在下方选择地区。',
    sp_addr: '', sp_hours: (h) => `开放时间：${h.replace('~', '至')}`, sp_unknown: '未登记开放时间，请出发前先打电话确认',
    sp_phone: '电话号码：', sp_intro: '名称和地址以韩文显示在屏幕上',
    print_heading: (a) => `避寒所：${a}`,
    print_sub: '天冷时，请到附近的避寒所取暖。出发前请先打电话确认是否开放。',
    th_name: '名称', th_addr: '地址', th_hours: '开放时间', th_tel: '电话',
    print_more: (n) => `还有 ${n} 处未列出，请选择更小的地区后重新打印。`,
    print_119: '如有人身体非常冰冷、意识模糊或说话不清，请立即拨打 119。中文咨询：1345。',
    print_call: '请电话确认', near_area: '您附近', print_mobile: '手机查看',
    src_basis: (snap, n) => `截至 ${snap}，共 ${n} 处。`, src_link: '查看原始资料', src_prefix: '资料：',
    load_fail_t: '无法加载避寒所信息。', load_fail_b: '请检查网络连接后重新打开。',
    show_title: '请把这个画面给韩国人看', show_close: '关闭', reads_as: '读法',
  },
};

/* 한국어 이름을 로마자로 대략 옮긴다 (국어의 로마자 표기법 기본 규칙만 적용, 참고용) */
const RR = (() => {
  const I = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  const V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  const F = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  // 받침이 다음 글자 첫소리 ㅇ 자리로 넘어갈 때의 소리
  const LIAISON = { 1: 'g', 2: 'kk', 4: 'n', 7: 'd', 8: 'r', 16: 'm', 17: 'b', 19: 's', 20: 'ss', 22: 'j', 23: 'ch', 24: 'k', 25: 't', 26: 'p' };
  return function romanize(str) {
    const syl = [];
    for (const ch of str) {
      const c = ch.codePointAt(0) - 0xAC00;
      if (c >= 0 && c < 11172) syl.push({ i: Math.floor(c / 588), v: Math.floor((c % 588) / 28), f: c % 28 });
      else syl.push({ raw: ch });
    }
    let out = '';
    for (let k = 0; k < syl.length; k++) {
      const s = syl[k], n = syl[k + 1];
      if (s.raw != null) { out += s.raw; continue; }
      let ini = I[s.i];
      const prev = syl[k - 1];
      if (prev && prev.raw == null && s.i === 11 && LIAISON[prev.f]) ini = LIAISON[prev.f];
      if (prev && prev.raw == null && s.i === 5 && (prev.f === 8 || prev.f === 4)) ini = 'l';
      else if (prev && prev.raw == null && s.i === 5 && (prev.f === 21 || prev.f === 16)) ini = 'n'; // ㅇ·ㅁ 받침 뒤 ㄹ → n (경로당 gyeongnodang)
      let fin = F[s.f];
      if (n && n.raw == null && n.i === 11 && LIAISON[s.f]) fin = '';
      if (s.f === 8 && n && n.raw == null && n.i === 5) fin = 'l';
      if (s.f === 4 && n && n.raw == null && n.i === 5) fin = 'l';
      out += ini + V[s.v] + fin;
    }
    return out;
  };
})();

/* 쉼터 이름 읽는 법: 흔한 낱말 앞에서 띄어 쓴 뒤 단어마다 로마자로 옮긴다 */
const NAME_WORDS = ['행정복지센터', '주민센터', '경로당', '복지관', '노인회관', '마을회관', '회관', '센터', '도서관', '보건소', '보건지소', '군청', '구청', '은행', '지점', '출장소'];
function romanizeName(name) {
  let s = name.replace(/[()]/g, ' ');
  for (const w of NAME_WORDS) s = s.split(w).join(' ' + w + ' ');
  return s.split(/\s+/).filter(Boolean).map((w) => (w.length > 1 && /[읍면동리]$/.test(w) && !NAME_WORDS.includes(w)) ? romanizePlace(w) : cap(RR(w))).join(' ');
}

/* 행정동 이름: 끝의 읍·면·동·리를 하이픈으로 분리 (예: 현풍읍 → Hyeonpung-eup) */
function romanizePlace(name) {
  const m = name.match(/^(.+?)(\d*)(읍|면|동|리|가)$/);
  if (!m) return cap(RR(name));
  const suf = { 읍: 'eup', 면: 'myeon', 동: 'dong', 리: 'ri', 가: 'ga' }[m[3]];
  return cap(RR(m[1])) + m[2] + '-' + suf;
}
function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
