/* Urbify — 픽토그램(청록 원 안의 흰 그림)과 선 아이콘 */
(function (G) {
  'use strict';
  const UDS = G.UDS;

  /* 24×24 기준. s: 선(stroke) 경로, f: 채움(fill) 경로, fs: 농도가 다른 채움 면 [[경로, 불투명도], ...] */
  const GLYPH = {
    // 표현 전환: 같은 정육면체를 면으로 칠한 것(채색)과 모서리만 그린 것(선 도면)
    shade: { fs: [['M12 4l7 4.05-7 4.05-7-4.05z', 1], ['M19 8.9v8.1l-6.5 3.75v-8.1z', 0.74], ['M5 8.9l6.5 3.75v8.1L5 17z', 0.46]] },
    wire: { s: 'M12 3.9l7 4.05v8.1l-7 4.05-7-4.05v-8.1zM12 12l7-4.05M12 12L5 7.95M12 12v8.1', w: 1.5 },
    select: { f: 'M6.5 4.2l11.2 8.3-5 1 2.7 5.5-2.1 1-2.7-5.5-4.1 3.2z' },
    erase: { s: 'M8.8 18.2L5 14.4l8.6-8.6 5 5-7.4 7.4zM9.6 9.8l5 5M11 18.2h8' },
    // 이동: 네 방향 화살표
    move: { s: 'M12 3.8v16.4M3.8 12h16.4M9.6 6.2L12 3.8l2.4 2.4M9.6 17.8l2.4 2.4 2.4-2.4M6.2 9.6L3.8 12l2.4 2.4M17.8 9.6l2.4 2.4-2.4 2.4', w: 1.6 },
    // 대상지: 격자형 신시가지 · 불규칙한 구도심 · 지도 그림
    grid: { s: 'M5 5h14v14H5zM5 9.7h14M5 14.3h14M9.7 5v14M14.3 5v14', w: 1.5 },
    oldtown: { s: 'M5 5h14v14H5zM5 10.8l14-2.6M9.8 5l1.6 14M11 14l8 1.5', w: 1.5 },
    map: { s: 'M4 6.6l5.2-2 5.6 2 5.2-2v12.8l-5.2 2-5.6-2-5.2 2zM9.2 4.6v12.8M14.8 6.6v12.8', w: 1.5 },
    // 화면 배치: 나란히(두 칸) · 평면(위에서 본 가구) · 3D(상자)
    vsplit: { s: 'M3.8 6.2h16.4v11.6H3.8zM12 6.2v11.6', w: 1.6 },
    vplan: { s: 'M4.6 4.6h14.8v14.8H4.6zM4.6 10.6h14.8M10.6 10.6v8.8', w: 1.6 },
    v3d: { s: 'M12 3.9l7 4.05v8.1l-7 4.05-7-4.05v-8.1zM12 12l7-4.05M12 12L5 7.95M12 12v8.1', w: 1.5 },
    // 그림자 · 사람·차량 · 시각(해) · 레이어
    pshadow: { f: 'M10.2 3.6a4.9 4.9 0 110 9.8 4.9 4.9 0 010-9.8z', fs: [['M13.2 15.6c3.6 0 6.6.9 6.6 2.1s-3 2.1-6.6 2.1-6.6-.9-6.6-2.1 3-2.1 6.6-2.1z', 0.55]] },
    ptraffic: { f: 'M7.3 3.4a1.6 1.6 0 110 3.2 1.6 1.6 0 010-3.2z', s: 'M7.1 8.5l-1.9 3.6M7.1 8.5l-.3 4.1 1.6 2.3.4 4.4M6.8 12.6L4.7 19.3M12.6 18.9v-3.1l1.1-3h5.2l1.1 3v3.1M12.6 17.1h7.4', w: 1.6 },
    psun: { f: 'M12 8.3a3.7 3.7 0 110 7.4 3.7 3.7 0 010-7.4z', s: 'M12 3.4v2.2M12 18.4v2.2M3.4 12h2.2M18.4 12h2.2M5.9 5.9l1.5 1.5M16.6 16.6l1.5 1.5M5.9 18.1l1.5-1.5M16.6 7.4l1.5-1.5', w: 1.6 },
    players: { s: 'M12 4.4l7.8 4.2-7.8 4.2-7.8-4.2zM4.2 12.6l7.8 4.2 7.8-4.2M4.2 16.2l7.8 4.2 7.8-4.2', w: 1.5 },
    // 단지 안 길: 모서리가 둥근 단지내도로 · 징검돌 같은 오솔길
    estate: { s: 'M5 19.6V12.2a5.2 5.2 0 015.2-5.2h9.2M9.4 19.6v-7.1a1.4 1.4 0 011.4-1.4h8.6', w: 1.6 },
    trail: { f: 'M5.2 16.9a1.35 1.35 0 110 2.7 1.35 1.35 0 010-2.7zM9.3 14.4a1.35 1.35 0 110 2.7 1.35 1.35 0 010-2.7zM12.9 11.2a1.35 1.35 0 110 2.7 1.35 1.35 0 010-2.7zM16.1 7.7a1.35 1.35 0 110 2.7 1.35 1.35 0 010-2.7zM19.1 4.3a1.35 1.35 0 110 2.7 1.35 1.35 0 010-2.7z' },
    // 수공간: 원형 연못 · 둥근 사각 연못 · 자유형(곡선) 연못 · 하천
    pond: { s: 'M12 5.2a6.8 6.8 0 110 13.6 6.8 6.8 0 010-13.6zM8.6 12.4c1.1-.9 2.3-.9 3.4 0s2.3.9 3.4 0', w: 1.6 },
    pondrect: { s: 'M7 5.8h10a3 3 0 013 3v6.4a3 3 0 01-3 3H7a3 3 0 01-3-3V8.8a3 3 0 013-3zM8.6 12.4c1.1-.9 2.3-.9 3.4 0s2.3.9 3.4 0', w: 1.6 },
    pondfree: { s: 'M6.6 7.4c2.6-2.9 6.8-1.6 9 .3 2.3 2 4.8 3.5 3.5 7-1.3 3.4-5.8 4.8-9.4 3.7C6 17.3 3.6 15 4.4 11.7c.4-1.7 1.3-3.1 2.2-4.3zM8.8 12.6c1.1-.9 2.3-.9 3.4 0s2.3.9 3.4 0', w: 1.6 },
    river: { s: 'M3.4 8.6c2.9-2.3 5.6-2.3 8.6 0s5.7 2.3 8.6 0M3.4 15.4c2.9-2.3 5.6-2.3 8.6 0s5.7 2.3 8.6 0M9.4 7.2v9.6M14.6 7.4v9.6', w: 1.6 },
    // 임의생성: 주사위
    dice: { s: 'M5.2 5.2h13.6v13.6H5.2z', f: 'M9 7.6a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8zM15 13.6a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8zM12 10.6a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8z', w: 1.6 },
    // 회전교차로: 가운데 섬과 도는 방향
    rabout: { s: 'M12 9.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6zM12 5.2a6.8 6.8 0 016.8 6.8M12 18.8A6.8 6.8 0 015.2 12M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M16.2 10.2l2.6 1.8 1.6-2.6M7.8 13.8L5.2 12l-1.6 2.6', w: 1.5 },
    // 실제 지역: 높이가 제각각인 건물 매스(자료로 세운 현황 건물)
    city: { s: 'M3.6 20.2h16.8M5.6 20.2v-8.6h3.8v8.6M9.4 20.2V5.6h5.2v14.6M14.6 20.2v-5.8h3.8v5.8M11.4 9h1.2M11.4 12.2h1.2M11.4 15.4h1.2', w: 1.5 },
    // 임의생성: 칸마다 다르게 나뉜 가구(막다른 T자 가로) · 빈 대상지: 점선 테두리와 더하기
    random: { s: 'M5 5h14v14H5zM10.4 5v14M10.4 10.2H19M5 14.4h5.4M15 10.2V19', w: 1.5 },
    blank: { s: 'M5 7.6V5h2.6M10.6 5h2.8M16.4 5H19v2.6M19 10.6v2.8M19 16.4V19h-2.6M13.4 19h-2.8M7.6 19H5v-2.6M5 13.4v-2.8M12 9.2v5.6M9.2 12h5.6', w: 1.5 },
    road: { s: 'M7 4v16M17 4v16M12 4.8v2.6M12 10.7v2.6M12 16.6v2.6' },
    roadwide: { s: 'M5 4v16M19 4v16M12 4v16M8.5 5v2.4M8.5 10.8v2.4M8.5 16.6v2.4M15.5 5v2.4M15.5 10.8v2.4M15.5 16.6v2.4' },
    ped: { f: 'M12.6 3.4a1.7 1.7 0 110 3.4 1.7 1.7 0 010-3.4z', s: 'M12.2 8.4l-2.6 1.5-1 3.3M12.2 8.4l-.9 5 2.3 2.6.7 4.2M11.3 13.4l-1.3 3.4-2.2 3.3M12.6 9l1.7 2.4 2.6 1' },
    shared: { f: 'M8 4.6a1.5 1.5 0 110 3 1.5 1.5 0 010-3z', s: 'M7.8 9l-1.7 3.4M7.8 9l-.4 4 1.6 2.2.4 3.8M7.4 13l-2 5.6M13 17.6v-3l1-2.6h4.6l1 2.6v3M13 16.4h7.6M14.4 18.8v-1.2M19.2 18.8v-1.2' },
    tree: { f: 'M12 3.2a5.2 5.2 0 014 8.5 3.9 3.9 0 01-3.1 3.5v4h1.9v1.6H9.2v-1.6h1.9v-4a3.9 3.9 0 01-3.1-3.5 5.2 5.2 0 014-8.5z' },
    shrub: { f: 'M4.6 17.8a3.4 3.4 0 012.5-5.6 4.4 4.4 0 018-1.5 3.6 3.6 0 014.3 7.1z', s: 'M3.5 19.6h17' },
    light: { s: 'M9 20.2V8a4.4 4.4 0 014.4-4.4h2.2M6.8 20.2h4.4', f: 'M14.4 2.9h4.2l-.7 2.6h-2.8z' },
    bench: { s: 'M4.6 13h14.8M6 13v5M18 13v5M5.6 9h12.8M7.4 9v4M16.6 9v4' },
    bus: { s: 'M6.2 16.8V6.6a2 2 0 012-2h7.6a2 2 0 012 2v10.2zM6.2 11.6h11.6M8 19.2v-2.4M16 19.2v-2.4M3.8 8.4v2.6M20.2 8.4v2.6', f: 'M8.2 13.6h2v1.4h-2zM13.8 13.6h2v1.4h-2z' },
    bollard: { s: 'M10 20V8.6a2 2 0 014 0V20M7.6 20h8.8M10 12h4' },
    bike: { s: 'M7 12.2a3.3 3.3 0 100 6.6 3.3 3.3 0 000-6.6zM17 12.2a3.3 3.3 0 100 6.6 3.3 3.3 0 000-6.6zM7 15.5l3.4-6.3h4.1l2.5 6.3M10.4 9.2l3.3 6.3M9 9.2h2.6M14 7.2h2.2' },
    pm: { s: 'M7.6 15.6a2 2 0 100 4 2 2 0 000-4zM17.4 15.6a2 2 0 100 4 2 2 0 000-4zM9.6 17.6h5.8M15.4 17.6L13.6 5h-2.8' },
    smart: { s: 'M12 20.2V11M9.2 20.2h5.6M8.8 8.2a4.6 4.6 0 016.4 0M6.6 5.8a7.8 7.8 0 0110.8 0', f: 'M12 9.2a1 1 0 110 2 1 1 0 010-2z' },
    box: { s: 'M5.6 8h12.8v11.4H5.6zM4.4 8h15.2M12.9 10.4l-2.5 3.8h2.6l-1.3 3.6' },
    hydrant: { s: 'M9.2 20V11a2.8 2.8 0 015.6 0v9M7.4 20h9.2M6.8 13.4h2.4M14.8 13.4h2.4M10.4 6.6h3.2M12 6.6V4.4' },
    car: { s: 'M5.6 16.4v-3.6l1.6-4.3a2 2 0 011.9-1.3h5.8a2 2 0 011.9 1.3l1.6 4.3v3.6zM7.2 18.8v-2.4M16.8 18.8v-2.4M6.4 11.6h11.2', f: 'M7.6 13.4h2v1.3h-2zM14.4 13.4h2v1.3h-2z' },
    parking: { s: 'M9.4 18.6V5.6h3.9a3.6 3.6 0 010 7.2H9.4' },
    leaf: { s: 'M6 18.4c-.4-7.4 3.8-11.6 12.2-12.4.2 8.2-3.8 12.6-11 12.4M6 18.4l7.2-7.4' },
    median: { s: 'M3.6 18.6h16.8M6.6 18.6v-3.2h10.8v3.2', f: 'M12 5.2a3.6 3.6 0 012.6 6 2.7 2.7 0 01-1.9 2.3v1.9h-1.4v-1.9a2.7 2.7 0 01-1.9-2.3 3.6 3.6 0 012.6-6z' },
    furniture: { s: 'M7 20V7.6A3.6 3.6 0 0110.6 4h1.2M5.2 20h3.6M13 16h6.4M14 16v4M18.4 16v4M13.6 13h5.2', f: 'M11 3.2h3.2l-.5 2.1h-2.2z' },
    biketrack: { s: 'M7.6 12.6a2.9 2.9 0 100 5.8 2.9 2.9 0 000-5.8zM16.4 12.6a2.9 2.9 0 100 5.8 2.9 2.9 0 000-5.8zM7.6 15.5l3-5.5h3.6l2.2 5.5M10.6 10l2.9 5.5M9.4 10h2.2M3.4 5.6h17.2' },
    pipe: { s: 'M3.6 12h4.2M16.2 12h4.2M12 7.8a4.2 4.2 0 100 8.4 4.2 4.2 0 000-8.4z' },
    building: { s: 'M6 20V5.4h8.4V20M14.4 10h3.8v10M4.4 20h15.2M8.4 8.4h1.6M11 8.4h1.2M8.4 11.6h1.6M11 11.6h1.2M8.4 14.8h1.6M11 14.8h1.2' },
    // 건물 놓기: 주거(박공집) · 주상복합(저층 상가 위 탑) · 상업(차양 달린 점포) · 공공(박공과 열주) · 전통시장(둥근 지붕 장옥). 업무는 building
    house: { s: 'M4.4 11.6L12 5l7.6 6.6M6.6 9.8v9.8h10.8V9.8M10.3 19.6v-5.2h3.4v5.2' },
    mixedb: { s: 'M4.6 13h14.8v6.6H4.6zM8.2 13V4.6h7.6V13M10.6 7.4h2.8M10.6 10h2.8M7.6 19.6v-3.4h3M13.6 16.2h3.2' },
    shop: { s: 'M4.8 10l1.4-4.6h11.6L19.2 10zM6.2 10v9.6h11.6V10M9.4 5.4L9 10M12 5.4V10M14.6 5.4L15 10M10.2 19.6v-5.4h3.6v5.4' },
    civic: { s: 'M4.2 9.8L12 5l7.8 4.8zM6.6 12.2v5.2M10.2 12.2v5.2M13.8 12.2v5.2M17.4 12.2v5.2M4.6 19.6h14.8' },
    markethall: { s: 'M4.4 11.6C5.4 7.8 8.4 5.6 12 5.6s6.6 2.2 7.6 6zM6.4 11.6v8M17.6 11.6v8M4.6 19.6h14.8M10.1 19.6v-4.8h3.8v4.8' },
    park: { f: 'M9 4a4.2 4.2 0 013.3 6.8A3.2 3.2 0 019.8 13.6V17h-1.6v-3.4a3.2 3.2 0 01-2.5-2.8A4.2 4.2 0 019 4z', s: 'M3.6 19.6h16.8M14.6 16h5M15.6 16v3.6M18.8 16v3.6' },
    plaza: { s: 'M4 19.6h16M5.6 19.6V8.4L12 4.4l6.4 4M12 19.6v-7M8.4 13h7.2' },
    // 되돌리기 · 다시 하기(원 안의 굽은 화살표)
    undo: { s: 'M9.2 6.8L5.6 10.4l3.6 3.6M5.6 10.4h8a4.2 4.2 0 010 8.4h-2.4', w: 1.9 },
    redo: { s: 'M14.8 6.8l3.6 3.6-3.6 3.6M18.4 10.4h-8a4.2 4.2 0 000 8.4h2.4', w: 1.9 },
  };

  /* 화면 도구용 선 아이콘(검정 선) */
  const LINE = {
    search: 'M10.4 4.4a6 6 0 110 12 6 6 0 010-12zM14.8 14.8l4.8 4.8',
    undo: 'M8.6 6.4L4.4 10.6l4.2 4.2M4.4 10.6h9.4a4.8 4.8 0 010 9.6h-3.2',
    redo: 'M15.4 6.4l4.2 4.2-4.2 4.2M19.6 10.6h-9.4a4.8 4.8 0 000 9.6h3.2',
    layers: 'M12 4.2l8 4.4-8 4.4-8-4.4zM4 12.8l8 4.4 8-4.4M4 16.4l8 4.4 8-4.4',
    file: 'M6.4 3.8h7.4l3.8 3.8v12.6H6.4zM13.6 3.8v4h4',
    download: 'M12 4.4v10.2M8 10.8l4 4 4-4M5 19.4h14',
    upload: 'M12 15V4.8M8 8.6l4-4 4 4M5 19.4h14',
    help: 'M9.4 9.2a2.7 2.7 0 115 1.4c-.7 1-2.3 1.4-2.3 3M12.1 17v.6M12 3.6a8.4 8.4 0 100 16.8 8.4 8.4 0 000-16.8z',
    fit: 'M4.4 9V4.4H9M15 4.4h4.6V9M19.6 15v4.6H15M9 19.6H4.4V15',
    max: 'M5 5h14v14H5zM5 9.4h14',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    trash: 'M5 7.2h14M9.8 7.2V5h4.4v2.2M6.8 7.2l1 12h8.4l1-12M10.4 10.6v5.6M13.6 10.6v5.6',
    left: 'M14.4 6l-6 6 6 6',
    right: 'M9.6 6l6 6-6 6',
    up: 'M6 14.4l6-6 6 6',
    down: 'M6 9.6l6 6 6-6',
    swap: 'M8 4.6v14.2M5 7.8l3-3.2 3 3.2M16 19.4V5.2M13 16.2l3 3.2 3-3.2',
    sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7',
    close: 'M6 6l12 12M18 6L6 18',
    check: 'M5 12.6l4.4 4.4L19 7.4',
    reset: 'M5.2 12a6.8 6.8 0 106.8-6.8H8.4M10.8 2.6L8 5.2l2.8 2.6',
    shuffle: 'M4 7.4h3.6c2.2 0 3.4 1.2 4.4 3.2l1 2.2c1 2 2.2 3.2 4.4 3.2H20M4 16h3.6c1.4 0 2.4-.5 3.2-1.4M13.2 8.8c.8-.9 1.8-1.4 3.2-1.4H20M17.4 4.8L20 7.4l-2.6 2.6M17.4 13.4L20 16l-2.6 2.6',
    more: 'M5.4 12h.2M12 12h.2M18.6 12h.2',
    panel: 'M4.4 5h15.2v14H4.4zM14.6 5v14',
    copy: 'M8.6 8.6h10.8v10.8H8.6zM5 15.4V5h10.4',
    rotl: 'M7.2 7.6A6.8 6.8 0 1 1 5.4 13.6M7.2 3.6v4h4',
    move: 'M12 3.8v16.4M3.8 12h16.4M9.6 6.2L12 3.8l2.4 2.4M9.6 17.8l2.4 2.4 2.4-2.4M6.2 9.6L3.8 12l2.4 2.4M17.8 9.6l2.4 2.4-2.4 2.4',
    rotr: 'M16.8 7.6a6.8 6.8 0 1 0 1.8 6M16.8 3.6v4h-4',
    rot90: 'M6 18V9.4a3.4 3.4 0 0 1 3.4-3.4H17M14 3l3 3-3 3M6 18h12',
    flipu: 'M12 3.6v16.8M9.4 7L4 12l5.4 5zM14.6 7L20 12l-5.4 5z',
    flipv: 'M3.6 12h16.8M7 9.4L12 4l5 5.4zM7 14.6L12 20l5-5.4z',
    eye: 'M2.8 12s3.4-6 9.2-6 9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6zM12 9.4a2.6 2.6 0 100 5.2 2.6 2.6 0 000-5.2z',
    warn: 'M12 4.2l8.6 15H3.4zM12 10v4.4M12 16.6v.4',
    map: 'M4 6.6l5.2-2 5.6 2 5.2-2v12.8l-5.2 2-5.6-2-5.2 2zM9.2 4.6v12.8M14.8 6.6v12.8',
    moon: 'M19.4 14.2A7.8 7.8 0 019.8 4.6a7.8 7.8 0 109.6 9.6z',
    crop: 'M7 3.6V17h13.4M3.6 7H17v13.4',
    ruler: 'M4 15.4L15.4 4l4.6 4.6L8.6 20zM7.6 13.4l1.6 1.6M10.2 10.8l1.6 1.6M12.8 8.2l1.6 1.6',
    drop: 'M13.4 6.2l4.4 4.4M15.8 3.8a2.3 2.3 0 013.3 3.3l-2.4 2.4-3.3-3.3zM14.6 9.6l-7.4 7.4-3 .8.8-3 7.4-7.4',
    cube: 'M12 3.6l7.6 4.2v8.4L12 20.4l-7.6-4.2V7.8zM4.4 7.8L12 12l7.6-4.2M12 12v8.4',
    image: 'M4.4 5.4h15.2v13.2H4.4zM4.4 15.4l4.2-4.2 3.6 3.6 2.6-2.6 4.8 4.4M15.2 9.2h.2',
    // 왼쪽 메뉴의 묶음 단추: 대상지 · 도로 그리기 · 가로시설물 · 조경
    site: 'M5 8.4l6.2-3.6 7.8 2.4-1.2 9.6-8 2.4-5.6-4zM12 9.9a2 2 0 100 4 2 2 0 000-4z',
    roadl: 'M7 4v16M17 4v16M12 4.8v2.6M12 10.7v2.6M12 16.6v2.6',
    benchl: 'M4.6 13h14.8M6 13v5M18 13v5M5.6 9h12.8M7.4 9v4M16.6 9v4',
    bldl: 'M6 20V5.4h8.4V20M14.4 10h3.8v10M4.4 20h15.2M8.6 8.6h3.2M8.6 11.8h3.2M8.6 15h3.2',
    treel: 'M12 3.6c2.9 0 5.2 2.3 5.2 5.2 0 1.3-.5 2.5-1.2 3.4-.3 1.9-2 3.4-4 3.4s-3.7-1.5-4-3.4a5.2 5.2 0 01-1.2-3.4c0-2.9 2.3-5.2 5.2-5.2zM12 11.6v8.8M9.4 20.4h5.2',
    // 단축키(자판) · 가구 채우기(네 칸)
    keyboard: 'M3.6 7.2h16.8v9.6H3.6zM7 10.3h.01M10 10.3h.01M13 10.3h.01M16.6 10.3h.01M8.2 13.6h7.6',
    gridl: 'M4.6 4.6h6.1v6.1H4.6zM13.3 4.6h6.1v6.1h-6.1zM4.6 13.3h6.1v6.1H4.6zM13.3 13.3h6.1v6.1h-6.1z',
    // 프로젝트 메뉴: 폴더 · 새 프로젝트(더하기가 든 문서)
    folder: 'M4.2 7V18.4h15.6V9h-7.6L10.4 7z',
    newfile: 'M6.4 3.8h7.4l3.8 3.8v12.6H6.4zM13.6 3.8v4h4M12 11.6v5M9.5 14.1h5',
    // 획지 나누기: 나란히(세로 금) · 앞뒤로(가로 금)
    splitu: 'M4.6 6h14.8v12H4.6zM12 6v12',
    splitv: 'M4.6 6h14.8v12H4.6zM4.6 12h14.8',
    // 크게 보기 · 원래 화면으로
    expand: 'M14 4.6h5.4V10M19.4 4.6l-6 6M10 19.4H4.6V14M4.6 19.4l6-6',
    shrink: 'M19.4 10H14V4.6M14 10l5.6-5.6M4.6 14H10v5.4M10 14l-5.6 5.6',
    // 사람·차량: 걷는 사람과 승용차
    traffic: 'M7.2 3.6a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM7 8.6l-1.9 3.6M7 8.6l-.3 4.1 1.6 2.3.4 4.4M6.7 12.7L4.6 19.4M12.4 19v-3.2l1.1-3h5.2l1.1 3V19M12.4 17.2h8.4M14 19.9v-1.1M19.2 19.9v-1.1',
    // 그림자: 둥근 물체와 바닥에 진 그늘
    shadow: 'M10.4 3.4a5.3 5.3 0 100 10.6 5.3 5.3 0 000-10.6z',
    // 글자(이름) 켜고 끄기: 대문자 T
    label: 'M5.2 5.4h13.6M12 5.4v13.4M9.2 18.8h5.6',
    // AI 렌더: 반짝이는 큰 별과 작은 별
    spark: 'M10.4 4.2l1.7 4.6 4.6 1.7-4.6 1.7-1.7 4.6-1.7-4.6-4.6-1.7 4.6-1.7zM17.6 14.6l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z',
  };
  const LINE_FILL = { shadow: 'M13.4 16.2c3.7 0 6.6.9 6.6 2.1s-2.9 2.1-6.6 2.1-6.6-.9-6.6-2.1 2.9-2.1 6.6-2.1z' };

  UDS.picto = function (name, size) {
    const g = GLYPH[name] || GLYPH.road;
    const sz = size || 28;
    return `<span class="picto" style="width:${sz}px;height:${sz}px"><svg viewBox="0 0 24 24" width="${Math.round(sz * 0.74)}" height="${Math.round(sz * 0.74)}" aria-hidden="true">` +
      (g.fs ? g.fs.map(([d, a]) => `<path d="${d}" fill="currentColor" fill-opacity="${a}"/>`).join('') : '') +
      (g.f ? `<path d="${g.f}" fill="currentColor"/>` : '') +
      (g.s ? `<path d="${g.s}" fill="none" stroke="currentColor" stroke-width="${g.w || 1.7}" stroke-linecap="round" stroke-linejoin="round"/>` : '') +
      '</svg></span>';
  };
  UDS.icon = function (name, size) {
    const d = LINE[name] || LINE.more;
    const sz = size || 18;
    const f = LINE_FILL[name];
    return `<svg class="ico" viewBox="0 0 24 24" width="${sz}" height="${sz}" aria-hidden="true">${f ? `<path d="${f}" fill="currentColor" fill-opacity="0.5"/>` : ''}<path d="${d}" fill="none" stroke="currentColor" stroke-width="${name === 'more' ? 2.6 : 1.7}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  };
  /* UDSim+와 같은 선 아이콘(20×20, 선 1.6): 왼쪽 위 도구 단추·묶음·아래 메뉴에 써서 두 앱의 화면을 맞춘다(v28, 교수님 말씀 2026-12-13 01:50) */
  const UIC = {
    // online (alpha.59): the cloud, a person, an assignment, a link, a goal met and one missed
    cloud: '<path d="M6 15.5h8.6a3.2 3.2 0 0 0 .3-6.4 4.8 4.8 0 0 0-9.3-.6A3.5 3.5 0 0 0 6 15.5z"/>',
    user: '<circle cx="10" cy="6.8" r="3.2"/><path d="M3.8 16.8c.7-3.2 3.2-5 6.2-5s5.5 1.8 6.2 5"/>',
    task: '<path d="M7.4 4H6a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 6 17h8a1.5 1.5 0 0 0 1.5-1.5v-10A1.5 1.5 0 0 0 14 4h-1.4"/><rect x="7.4" y="2.8" width="5.2" height="2.6" rx=".8"/><path d="m7.3 11.1 1.9 1.9 3.6-3.9"/>',
    link: '<path d="M8.6 11.4a3.2 3.2 0 0 0 4.5 0l2.3-2.3a3.2 3.2 0 0 0-4.5-4.5l-.9.9"/><path d="M11.4 8.6a3.2 3.2 0 0 0-4.5 0l-2.3 2.3a3.2 3.2 0 0 0 4.5 4.5l.9-.9"/>',
    ok: '<path d="m4.8 10.4 3.3 3.3 7.1-7.4"/>',
    no: '<path d="m5.8 5.8 8.4 8.4M14.2 5.8l-8.4 8.4"/>',
    add: '<path d="M10 4.5v11M4.5 10h11"/>',
    // the 3D wind's volume (a box of air) and its vertical section (a wall cut through it), alpha.46
    volume: '<path d="M10 3.5l6 3.2v6.6L10 16.5l-6-3.2V6.7z"/><path d="M4 6.7l6 3.2 6-3.2M10 9.9v6.6"/>',
    section: '<path d="M3 16.5h14"/><rect x="5.5" y="4" width="9" height="12.5" rx=".8"/><path d="M5.5 8.5h9M5.5 12.5h9"/>',
    site: '<rect x="3.5" y="3.5" width="13" height="13" rx="1.5"/><path d="M3.5 8h13M3.5 12h13M8 3.5v13M12 3.5v13"/>',
    land: '<path d="M3.5 6.5 10 3l6.5 3.5L10 10z"/><path d="m3.5 10 6.5 3.5 6.5-3.5"/><path d="m3.5 13.5 6.5 3.5 6.5-3.5"/>',
    roads: '<path d="M6 3v14M14 3v14"/><path d="M10 3.5v2.5M10 9v2.5M10 14.5V17"/>',
    buildings: '<rect x="3.5" y="10" width="6" height="6.5" rx=".8"/><rect x="10.5" y="4" width="6" height="12.5" rx=".8"/><path d="M12.5 7h2M12.5 10h2M12.5 13h2"/>',
    compare: '<rect x="3" y="4.5" width="6" height="11" rx="1.2"/><rect x="11" y="4.5" width="6" height="11" rx="1.2"/>',
    plan: '<rect x="3.5" y="3.5" width="13" height="13" rx="1.5"/><path d="M3.5 10h6.5V3.5M10 10v6.5"/>',
    cube: '<path d="M10 2.8 16.5 6.4v7.2L10 17.2l-6.5-3.6V6.4z"/><path d="m3.5 6.4 6.5 3.6 6.5-3.6M10 10v7.2"/>',
    facade: '<rect x="4.5" y="3" width="11" height="14" rx="1"/><path d="M7.2 6.2h1.6M11.2 6.2h1.6M7.2 9.4h1.6M11.2 9.4h1.6M7.2 12.6h1.6M11.2 12.6h1.6"/>',
    rect: '<rect x="4" y="4" width="12" height="12" rx="1" stroke-dasharray="2.4 2"/>',
    brush: '<circle cx="10" cy="10" r="5.6"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/>',
    fill: '<path d="m9 3.5 6.5 6.5-5 5-6.5-6.5z"/><path d="M4 8.5h11.5"/><path d="M16.6 13.2c.8 1.2 1.2 2 1.2 2.6a1.2 1.2 0 0 1-2.4 0c0-.6.4-1.4 1.2-2.6z" fill="currentColor"/>',
    erase: '<path d="m11.2 4.2 4.6 4.6-7.4 7.4H5.4L3.6 14.4a1.4 1.4 0 0 1 0-2z"/><path d="M7.6 7.8l4.6 4.6M9 16.2h7.4"/>',
    road: '<path d="M4 16 16 4"/><path d="M7.2 16H4v-3.2M12.8 4H16v3.2"/>',
    iroad: '<path d="M4 16 16 4" stroke-dasharray="2.2 2.2"/><circle cx="4" cy="16" r="1.4"/><circle cx="16" cy="4" r="1.4"/>',
    stack: '<rect x="5" y="10" width="10" height="6.5" rx=".8"/><path d="M10 3v5M7.5 5.5h5"/>',
    building: '<path d="M4 16.5V7l6-3.5L16 7v9.5z"/><path d="M8 16.5v-4h4v4"/>',
    select: '<path d="m5 3.5 10 5.6-4.6 1.2-1.6 4.4z"/>',
    autofill: '<path d="M4 16.5h12"/><rect x="5" y="11" width="2.6" height="5.5" rx=".5"/><rect x="8.7" y="7.5" width="2.6" height="9" rx=".5"/><rect x="12.4" y="4" width="2.6" height="12.5" rx=".5"/>',
    undo: '<path d="M7.5 5 4 8.5 7.5 12"/><path d="M4 8.5h7.5a4.5 4.5 0 0 1 0 9H8"/>',
    redo: '<path d="M12.5 5 16 8.5 12.5 12"/><path d="M16 8.5H8.5a4.5 4.5 0 0 0 0 9H12"/>',
    export: '<path d="M10 3.5v9M6.5 9 10 12.5 13.5 9"/><path d="M4 13.5v2.2c0 .5.4.8.8.8h10.4c.4 0 .8-.3.8-.8v-2.2"/>',
    sliders: '<path d="M4 6h7M14.5 6H16M4 14h2M9.5 14H16"/><circle cx="12.8" cy="6" r="1.7"/><circle cx="7.8" cy="14" r="1.7"/>',
    info: '<circle cx="10" cy="10" r="6.8"/><path d="M10 9v4.5"/><circle cx="10" cy="6.6" r=".6" fill="currentColor"/>',
    help: '<circle cx="10" cy="10" r="6.8"/><path d="M8 8.2a2 2 0 1 1 2.8 1.8c-.5.2-.8.7-.8 1.2v.6"/><circle cx="10" cy="13.9" r=".6" fill="currentColor"/>',
    menu: '<path d="M4 6h12M4 10h12M4 14h12"/>',
    close: '<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>',
    copy: '<rect x="7" y="7" width="9" height="9.5" rx="1.2"/><path d="M13 7V5.2c0-.6-.5-1-1-1H5c-.6 0-1 .4-1 1V12c0 .6.4 1 1 1h2"/>',
    move: '<path d="M10 3v14M3 10h14M10 3 8 5M10 3l2 2M10 17l-2-2M10 17l2-2M3 10l2-2M3 10l2 2M17 10l-2-2M17 10l-2 2"/>',
    rotate: '<path d="M15.5 9.5a5.5 5.5 0 1 1-2-4.3"/><path d="M15.8 3.8v3.6h-3.6"/>',
    trash: '<path d="M4.5 6h11M8 6V4.5h4V6M6 6l.8 10.2c0 .5.4.8.8.8h4.8c.4 0 .8-.3.8-.8L14 6"/>',
    file: '<path d="M5.5 3.5h6l3 3v10h-9z"/><path d="M11.5 3.5v3h3"/>',
    parcels: '<rect x="3.5" y="3.5" width="13" height="13" rx="1.2"/><path d="M9 3.5v13M9 10h7.5"/>',
    divide: '<rect x="3.5" y="3.5" width="13" height="13" rx="1.2" stroke-dasharray="2 2"/><path d="M10 2v16" stroke-width="2"/>',
    merge: '<rect x="3.5" y="3.5" width="13" height="13" rx="1.2"/><path d="M10 6v8" stroke-dasharray="1.6 2.2"/><path d="M6.5 10h7"/>',
    autodivide: '<rect x="3.5" y="3.5" width="13" height="13" rx="1.2"/><path d="M7.8 3.5v13M12.2 3.5v13M3.5 10h13"/>',
    fit: '<path d="M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4"/><rect x="7.2" y="7.2" width="5.6" height="5.6" rx="1"/>',
    dice: '<rect x="3.5" y="3.5" width="13" height="13" rx="2.6"/><circle cx="7.1" cy="7.1" r="1" fill="currentColor"/><circle cx="12.9" cy="7.1" r="1" fill="currentColor"/><circle cx="10" cy="10" r="1" fill="currentColor"/><circle cx="7.1" cy="12.9" r="1" fill="currentColor"/><circle cx="12.9" cy="12.9" r="1" fill="currentColor"/>',
    reset: '<path d="M4.6 10.5a5.4 5.4 0 1 0 1.9-4.6"/><path d="M4.4 3.6v3.7h3.7"/>',
    sheet: '<rect x="3.5" y="3.5" width="13" height="13" rx="1.2"/><path d="M3.5 8h13M3.5 12.2h13M8.5 3.5v13"/>',
    plus: '<path d="M5.5 3.5h6l3 3v10h-9z"/><path d="M11.5 3.5v3h3"/><path d="M10 9.2v5M7.5 11.7h5"/>',
    folder: '<path d="M3.5 6.2V15c0 .6.4 1 1 1h11c.6 0 1-.4 1-1V8.2c0-.6-.4-1-1-1h-5.3L8.6 5.2H4.5c-.6 0-1 .4-1 1z"/>',
    save: '<path d="M4.5 3.5h8.8l2.2 2.2v9.8c0 .6-.4 1-1 1h-10c-.6 0-1-.4-1-1V4.5c0-.6.4-1 1-1z"/><path d="M7 3.5v3.8h5.5V3.5M6.8 16.5v-5h6.4v5"/>',
    /* the wind: three gusts, two curling back (alpha.37) */
    wind: '<path d="M3 7.4h8.6a2.3 2.3 0 1 0-2.2-2.9"/><path d="M3 10.8h11.4a2.5 2.5 0 1 1-2.3 3.4"/><path d="M3 14.2h5.2"/>',
    /* heat: a thermometer with rays (alpha.39) */
    heat: '<path d="M8.4 11.7V4.9a1.6 1.6 0 0 1 3.2 0v6.8a3.3 3.3 0 1 1-3.2 0z"/><path d="M10 7.2v6.1"/><path d="M14.4 5.4h2.2M14.4 8.4h1.6"/>',
    /* Cooling (alpha.41): a tree whose crown shades the ground; its measures: a tree, a canopy on posts, a planted roof,
       permeable paving */
    // Cooling (alpha.47, his word of 2026-12-09, 19:06: the tree was not read as cooling): a thermometer whose heat goes down
    cool: '<path d="M6.9 11.7V4.9a1.6 1.6 0 0 1 3.2 0v6.8a3.3 3.3 0 1 1-3.2 0z"/><path d="M8.5 9.6v3.7"/><path d="M14.6 4.2v9.2M12.3 11.3l2.3 2.4 2.3-2.4"/>',
    ctree: '<circle cx="10" cy="7.6" r="4.4"/><path d="M10 12v4.5M7.8 16.5h4.4"/>',
    cshade: '<path d="M3.5 7.5 10 4.5l6.5 3z"/><path d="M5 7.5v9M15 7.5v9M3.5 16.5h13"/>',
    croof: '<rect x="4" y="9" width="12" height="7.5" rx=".8"/><path d="M4 9c1-2 2-2 3 0 1-2 2-2 3 0 1-2 2-2 3 0 1-2 2-2 3 0"/>',
    cpave: '<rect x="3.5" y="3.5" width="13" height="13" rx="1"/><path d="M8 3.5v13M12 3.5v13M3.5 8h13M3.5 12h13"/><circle cx="5.8" cy="5.8" r=".7" fill="currentColor"/><circle cx="14.2" cy="14.2" r=".7" fill="currentColor"/><circle cx="10" cy="10" r=".7" fill="currentColor"/>',
    /* surfaces and rainwater (alpha.43): a drop over the ground, half of it soaking in */
    eco: '<path d="M10 3.2c2.4 2.9 3.6 5 3.6 6.6a3.6 3.6 0 0 1-7.2 0c0-1.6 1.2-3.7 3.6-6.6z"/><path d="M3.5 16.5h13"/><path d="M6 16.5v-.9M10 16.5v-.9M14 16.5v-.9" stroke-dasharray="1 1"/>',
    /* road traffic noise (alpha.42): a speaker's cone and its waves */
    noise: '<path d="M3.5 8h2.6L10 5v10l-3.9-3H3.5z"/><path d="M12.6 7.6a3.4 3.4 0 0 1 0 4.8M14.8 5.6a6.2 6.2 0 0 1 0 8.8"/>',
    /* Environment: a leaf with its vein (alpha.37) */
    env: '<path d="M4.6 15.4C4.4 8.9 8.4 4.6 16 4c-.4 7.4-4.6 11.6-11.4 11.4z"/><path d="M4.6 15.4 11.2 8.8"/>',
    sun: '<circle cx="10" cy="10" r="3.3"/><path d="M10 2.8v1.8M10 15.4v1.8M2.8 10h1.8M15.4 10h1.8M4.9 4.9l1.3 1.3M13.8 13.8l1.3 1.3M4.9 15.1l1.3-1.3M13.8 6.2l1.3-1.3"/>',
    layers: '<path d="m10 3.5 6.5 3.5L10 10.5 3.5 7z"/><path d="m3.5 10.2 6.5 3.5 6.5-3.5"/><path d="m3.5 13.3 6.5 3.5 6.5-3.5"/>',
    expand: '<path d="M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4"/>',
    shrink: '<path d="M7.5 3.5v4h-4M16.5 7.5h-4v-4M12.5 16.5v-4h4M3.5 12.5h4v4"/>',
    mouse: '<rect x="5.5" y="3" width="9" height="14" rx="4.5"/><path d="M10 3v5M5.5 8h9"/>',
    chev: '<path d="m6 8 4 4 4-4"/>',
    chevUp: '<path d="m6 12 4-4 4 4"/>',
    quad: '<rect x="3.5" y="3.5" width="13" height="13" rx="1.5"/><path d="M10 3.5v13M3.5 10h13"/>',
    three: '<rect x="3.5" y="3.5" width="13" height="13" rx="1.5"/><path d="M11.5 3.5v13M11.5 10h5"/>',
    /* the items of a building, a pictogram each (his word of 2026-12-08, 03:13): its uses (what goes on
       in it), its roof, its facade type (its form) and the landmarks */
    'u-res': '<path d="M3.8 9.3 10 4.2l6.2 5.1"/><path d="M5.6 8v8.5h8.8V8"/><path d="M8.6 16.5v-3.9h2.8v3.9"/>',
    'u-ret': '<path d="M4.6 7.2h10.8l-.9 9.3H5.5z"/><path d="M7.5 9.2V6.3a2.5 2.5 0 0 1 5 0v2.9"/>',
    'u-off': '<rect x="3.4" y="7" width="13.2" height="9.3" rx="1.6"/><path d="M7.6 7V5.5c0-.6.4-1 1-1h2.8c.6 0 1 .4 1 1V7"/><path d="M3.4 11.2h13.2"/><path d="M9 11.2v1.6h2v-1.6"/>',
    'u-ind': '<path d="M3.4 16.5V9.6l4.2 2.6V9.6l4.2 2.6V4.2h3.4v12.3z"/><path d="M3.4 16.5h13.2"/>',
    'u-civ': '<path d="M3.4 7.6 10 4l6.6 3.6z"/><path d="M5.4 9.6v5M8.5 9.6v5M11.5 9.6v5M14.6 9.6v5"/><path d="M3.4 16.5h13.2"/>',
    'r-flat': '<path d="M5 16.5V8.4h10v8.1"/><path d="M3.6 8.4h12.8"/><path d="M3.6 16.5h12.8"/>',
    'r-gable': '<path d="M5.2 16.5V10.6M14.8 16.5V10.6"/><path d="M3.4 11.6 10 5.2l6.6 6.4"/><path d="M3.6 16.5h12.8"/>',
    'r-hip': '<path d="M5.2 16.5V10.6M14.8 16.5V10.6"/><path d="M3.4 10.6 6.9 6h6.2l3.5 4.6z"/><path d="M3.6 16.5h12.8"/>',
    'f-house': '<path d="M3.6 9.4 10 4.3l6.4 5.1"/><path d="M5.4 8.1v8.4h9.2V8.1"/><rect x="8.3" y="10.6" width="3.4" height="3" rx=".4"/>',
    'f-multi': '<rect x="4.2" y="6.8" width="11.6" height="9.7" rx=".8"/><path d="M6.9 9.6h1.6M11.5 9.6h1.6M6.9 13.2h1.6M11.5 13.2h1.6"/>',
    'f-shop': '<path d="M4.6 9.6v6.9h10.8V9.6"/><path d="M3.4 9.6 4.9 5.4h10.2l1.5 4.2z"/><path d="M8.4 16.5v-3.6h3.2v3.6"/>',
    'f-apt': '<rect x="6" y="2.8" width="8" height="13.7" rx=".8"/><path d="M8.2 5.8h3.6M8.2 8.6h3.6M8.2 11.4h3.6M8.2 14.2h3.6"/>',
    'f-office': '<path d="M5.8 16.5V5.6L14.2 3v13.5"/><path d="M8.6 16.5V4.9M11.4 16.5V4"/>',
    'f-pub': '<path d="M3.4 16.5h13.2"/><path d="M4.8 16.5v-5.4h10.4v5.4"/><path d="M6.7 11.1a3.3 3.3 0 0 1 6.6 0"/><path d="M10 7.8V5.4"/><path d="M8 13.6v2.9M12 13.6v2.9"/>',
    'f-shed': '<path d="M3.4 16.5V10l4.4-3.6V10l4.4-3.6V10l4.4-3.6v10.1z"/>',
    // a tall building's facade patterns (alpha.56): plain, bands at the slabs, fins, a diagonal grid, a mosaic of panels
    'p-none': '<rect x="6" y="2.8" width="8" height="13.7" rx=".8"/><path d="M3.6 16.5h12.8"/>',
    'p-bands': '<rect x="6" y="2.8" width="8" height="13.7" rx=".8"/><path d="M4.6 6.3h10.8M4.6 9.7h10.8M4.6 13.1h10.8"/>',
    'p-fins': '<rect x="6" y="2.8" width="8" height="13.7" rx=".8"/><path d="M8.7 2.8v13.7M11.3 2.8v13.7"/>',
    'p-diagrid': '<rect x="6" y="2.8" width="8" height="13.7" rx=".8"/><path d="M6 2.8 14 9.65 6 16.5M14 2.8 6 9.65 14 16.5"/>',
    'p-mosaic': '<rect x="6" y="2.8" width="8" height="13.7" rx=".8"/><path d="M8.2 5.2h1.6v1.6H8.2zM10.6 8.4h1.6V10h-1.6zM8.2 11.6h1.6v1.6H8.2zM10.6 13.4h1.6"/>',
    'k-bld': '<path d="M5.2 16.5V5.4h9.6v11.1"/><path d="M3.6 16.5h12.8"/><path d="M7.7 8.4h1.4M10.9 8.4h1.4M7.7 11.4h1.4M10.9 11.4h1.4"/>',
    'k-station': '<path d="M3.4 16.5h13.2"/><path d="M4.4 16.5v-5.6a5.6 5.6 0 0 1 11.2 0v5.6"/><path d="M7.4 16.5v-4.6a2.6 2.6 0 0 1 5.2 0v4.6"/>',
    'k-hall': '<path d="M2.4 9c1.4.4 2.7 0 3.6-1L7.6 4.8h4.8L14 8c.9 1 2.2 1.4 3.6 1"/><path d="M5.6 9.4v5.2M10 9.4v5.2M14.4 9.4v5.2"/><path d="M3.6 14.6h12.8v1.9H3.6z"/>',
    'k-gate': '<path d="M2.6 7.6c1.3.4 2.5 0 3.4-.9L7.5 3.8h5l1.5 2.9c.9.9 2.1 1.3 3.4.9"/><path d="M4.4 16.5V8.4h11.2v8.1"/><path d="M7.8 16.5v-3a2.2 2.2 0 0 1 4.4 0v3"/>',
    'k-pav': '<path d="M3.2 9.2 10 4.4l6.8 4.8z"/><path d="M5.2 9.2v5.2M14.8 9.2v5.2"/><path d="M3.8 14.4h12.4"/><path d="M5.6 16.5h8.8"/>',
    eye: '<path d="M2.8 10s2.7-4.8 7.2-4.8 7.2 4.8 7.2 4.8-2.7 4.8-7.2 4.8S2.8 10 2.8 10z"/><circle cx="10" cy="10" r="2.2"/>',
    // the views of the bottom bar (alpha.56, his word of 2026-12-10, 17:22): a box drawn to scale with its hidden edges, a box
    // whose edges run to two vanishing points, and a tower seen from straight above, its roof and its walls; Eye is the eye
    'v-axo': '<path d="M10 3 16.2 6.4v7.2L10 17l-6.2-3.4V6.4z"/><path d="m3.8 6.4 6.2 3.4 6.2-3.4M10 9.8V17"/><path d="M10 3v7.1m0 0-6.2 3.5m6.2-3.5 6.2 3.5" stroke-dasharray="1.3 1.5" opacity=".7"/>',
    'v-persp': '<path d="M10.5 6.8V17M3.6 5.4v8.2M16.6 5.6v8.3"/><path d="M3.6 13.6 10.5 17l6.1-3.1M3.6 5.4l6.9 1.4 6.1-1.2M3.6 5.4 10 3.6l6.6 2"/>',
    'v-top': '<rect x="3.5" y="3.5" width="13" height="13" rx="1"/><rect x="7.2" y="7.2" width="5.6" height="5.6" rx=".4"/><path d="m3.8 3.8 3.4 3.4m9-3.4-3.4 3.4m-9 9 3.4-3.4m9 3.4-3.4-3.4"/>',
    mobility: '<path d="M3.5 12.8V9.9l1.6-3.4c.2-.4.6-.7 1.1-.7h7.6c.5 0 .9.3 1.1.7l1.6 3.4v2.9z"/><path d="M3.5 9.9h13M5.6 6.6l1.1 3.3M14.4 6.6l-1.1 3.3"/><circle cx="6.4" cy="13.6" r="1.4"/><circle cx="13.6" cy="13.6" r="1.4"/>',
    play: '<path d="M7 5.2v9.6l7.6-4.8z" fill="currentColor" stroke-linejoin="round"/>',
    pause: '<path d="M7.2 5.5v9M12.8 5.5v9" stroke-width="2.2"/>',
    mark: '<rect x="3" y="11" width="4.4" height="5.5" rx=".7"/><rect x="7.8" y="7.4" width="4.4" height="9.1" rx=".7"/><rect x="12.6" y="3.5" width="4.4" height="13" rx=".7"/>',
  };
  UDS.uic = function (name, size) {
    const sz = size || 20;
    return `<svg class="uic" width="${sz}" height="${sz}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UIC[name] || ''}</svg>`;
  };
  UDS.SEG_ICON = { sidewalk: 'ped', furniture: 'furniture', planting: 'leaf', biketrack: 'biketrack', bikelane: 'bike', parking: 'parking', lane: 'car', bus: 'bus', median: 'median', shared: 'shared', pedestrian: 'ped', estate: 'estate', trail: 'trail' };
  UDS.USE_ICON = { res: 'house', mixed: 'mixedb', com: 'shop', off: 'building', pub: 'civic', market: 'markethall' };
  UDS.PRESET_ICON = { dae3: 'roadwide', jung1: 'roadwide', jung2: 'road', jung3: 'road', so1: 'road', shared8: 'shared', shared6: 'shared', ped8: 'ped', estate4: 'estate', trail2: 'trail' };
  UDS.WATER_ICON = { circle: 'pond', rect: 'pondrect', free: 'pondfree', river: 'river' };
})(typeof window !== 'undefined' ? window : globalThis);
