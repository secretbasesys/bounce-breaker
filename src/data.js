/* 바운스 브레이커 — 데이터 */
window.BB = window.BB || {};
BB.VERSION = "v1.3.2";

/* ------------------------------------------------------------ 팔레트/구역 */
BB.ZONES = [
  {
    key: "cave", name: "수정 동굴", short: "수정", bg: "bg_cave", tex: "tex_cave",
    gemA: "#5fd8ff", gemB: "#a78bfa", peg: ["#62d9ff", "#8f7bf0", "#7ef0c0"], accent: "#6fe3ff",
    desc: "별빛이 굳어 결정이 된 동굴. 부서진 결정 조각이 길을 밝힌다."
  },
  {
    key: "clock", name: "시계탑 유적", short: "시계탑", bg: "bg_clock", tex: "tex_clock",
    gemA: "#ffcf4d", gemB: "#ff9a5a", peg: ["#ffcf4d", "#ff9a5a", "#c58bff"], accent: "#ffb347",
    desc: "멈추지 않는 태엽이 스스로를 감는 탑. 시간이 조금씩 어긋나 있다."
  },
  {
    key: "forge", name: "심연 용광로", short: "용광로", bg: "bg_forge", tex: "tex_forge",
    gemA: "#ff7a3a", gemB: "#ff4d6a", peg: ["#ff7a3a", "#ffcf4d", "#ff6a8a"], accent: "#ff8a4d",
    desc: "땅 밑에서 끓는 쇳물이 강을 이룬다. 모든 것이 녹고 다시 태어난다."
  }
];

/* ------------------------------------------------------------ 영웅 */
BB.HEROES = [
  {
    id: "lumi", name: "루미", title: "연금술사", sprite: "h_lumi", hp: 70, color: "#8f7bf0",
    balls: ["magic", "split"],
    passive: "연금 폭발", passiveDesc: "매 샷 시작 시 35% 확률로 무작위 페그 1개가 황금 별이 된다.",
    desc: "물약 한 병이면 무엇이든 될 수 있다고 믿는 명랑한 연금술사.",
    shot: "orb"
  },
  {
    id: "kai", name: "카이", title: "화염기사", sprite: "h_kai", hp: 78, color: "#ff7a5a",
    balls: ["flame", "boulder"],
    passive: "불꽃 심장", passiveDesc: "황금 별(치명타) 페그의 위력이 2배가 아니라 2.6배가 된다.",
    desc: "불꽃을 벗 삼아 싸우는 기사. 마지막 한 발까지 물러서지 않는다.",
    shot: "fire"
  },
  {
    id: "rin", name: "린", title: "번개궁수", sprite: "h_rin", hp: 74, color: "#ffcf4d",
    balls: ["chain", "pierce"],
    passive: "전격 추적", passiveDesc: "한 샷에서 4콤보를 달성하면 번개가 다른 적 1명을 추가로 때린다(피해 11).",
    desc: "바람보다 빠른 화살을 쏘는 궁수. 번개줄을 타고 숨는다.",
    shot: "bolt"
  },
  {
    id: "bram", name: "브람", title: "철벽수도사", sprite: "h_bram", hp: 82, color: "#8ba4c0",
    balls: ["shield", "rubber"],
    passive: "철벽", passiveDesc: "매 샷 시작 시 방어막을 2 얻는다.",
    desc: "달걀도 깨지 않는 주먹을 단련한 수도사. 지키는 것이 곧 공격이다.",
    shot: "wave"
  }
];

/* ------------------------------------------------------------ 구슬 */
/* dmg: 페그 1개당 위력 / lv 당 +0.8 */
BB.BALLS = [
  { id: "magic", name: "마력탄", icon: "ball_magic", color: "#5fa8ff", dmg: 3.0, price: 0,
    desc: "반듯하고 힘 있는 기본 구슬. 모든 던전의 시작.", special: null },
  { id: "split", name: "분열탄", icon: "ball_split", color: "#7ee0ff", dmg: 2.0, price: 55,
    desc: "첫 충돌 후 2개로 갈라진다. 갈라진 구슬은 위력 60%.", special: "split" },
  { id: "pierce", name: "관통 창탄", icon: "ball_pierce", color: "#cfd6e6", dmg: 2.2, price: 55,
    desc: "페그를 뚫고 곧게 날아간다. 반동이 없어 깊숙이 꽂힌다.", special: "pierce" },
  { id: "chain", name: "번개 연쇄탄", icon: "ball_chain", color: "#ffe066", dmg: 2.0, price: 60,
    desc: "맞은 페그 주변 2개에 번개가 옮겨붙는다(70% 위력).", special: "chain" },
  { id: "flame", name: "화염 폭탄", icon: "ball_flame", color: "#ff7a2a", dmg: 2.4, price: 60,
    desc: "첫 충돌 지점에서 폭발해 주변 페그 6개를 태운다.", special: "flame" },
  { id: "shield", name: "철벽 방패탄", icon: "ball_shield", color: "#5fa8ff", dmg: 1.2, price: 50,
    desc: "페그를 맞힐 때마다 방어막 +1을 얻는다.", special: "shield" },
  { id: "bat", name: "흡혈 박쥐탄", icon: "ball_bat", color: "#a78bfa", dmg: 1.8, price: 65,
    desc: "4번째 충돌마다 체력을 2 회복한다.", special: "bat" },
  { id: "boulder", name: "거대 바위탄", icon: "ball_boulder", color: "#b3bfd4", dmg: 4.4, price: 70,
    desc: "무겁게 가라앉지만 한 방이 묵직하다. 충돌 시 보드가 흔들린다.", special: "boulder" },
  { id: "rubber", name: "도탄 고무탄", icon: "ball_rubber", color: "#ff8fb8", dmg: 1.8, price: 50,
    desc: "아주 잘 튀어 오래 굴러다닌다. 벽에서도 힘을 잃지 않는다.", special: "rubber" },
  { id: "poison", name: "독침탄", icon: "ball_poison", color: "#7ee06a", dmg: 1.6, price: 60,
    desc: "적을 중독시킨다. 적의 턴마다 2의 피해를 입힌다.", special: "poison" },
  { id: "frost", name: "서리 구슬", icon: "ball_frost", color: "#9fe8ff", dmg: 1.8, price: 60,
    desc: "적의 다음 행동을 1턴 늦춘다.", special: "frost" },
  { id: "comet", name: "혜성탄", icon: "ball_comet", color: "#ffb066", dmg: 2.0, price: 65,
    desc: "충돌할수록 뜨거워진다. 페그를 맞힐 때마다 이번 샷 위력 +0.6.", special: "comet" },
  { id: "drill", name: "드릴탄", icon: "ball_drill", color: "#cfd6e6", dmg: 3.0, price: 65,
    desc: "첫 페그를 뚫고 박힌다. 페그를 부술 때마다 골드 +1.", special: "drill" },
  { id: "echo", name: "메아리 구슬", icon: "ball_echo", color: "#c58bff", dmg: 2.0, price: 65,
    desc: "3번째 충돌마다 직전 충돌의 위력이 50%로 한 번 더 울린다.", special: "echo" },
  { id: "mirror", name: "거울 구슬", icon: "ball_mirror", color: "#9fe8ff", dmg: 2.2, price: 70,
    desc: "특수 페그(별·폭탄·보석)의 효과가 2배로 되돌아온다.", special: "mirror" },
  { id: "coin", name: "황금 구슬", icon: "ball_coin", color: "#ffcf4d", dmg: 1.2, price: 50,
    desc: "페그를 맞힐 때마다 골드 +1. 부자 되는 길.", special: "coin" },
  { id: "light", name: "빛의 구슬", icon: "ball_light", color: "#fff2a8", dmg: 2.0, price: 70,
    desc: "모든 페그를 밝게 비춘다. 이번 샷 동안 황금 별이 2배로 더 잘 나타난다.", special: "light" },
  { id: "quake", name: "균열 망치탄", icon: "ball_quake", color: "#e8b06a", dmg: 2.6, price: 70,
    desc: "4번째 충돌마다 균열이 퍼져 주변 페그 4개를 부순다.", special: "quake" },
  { id: "prism", name: "프리즘 구슬", icon: "ball_prism", color: "#bff4ff", dmg: 2.0, price: 65,
    desc: "특수 페그(별·폭탄·보석)를 맞히면 골드 +2와 추가 위력이 붙는다.", special: "prism" },
  { id: "storm", name: "폭풍 구슬", icon: "ball_storm", color: "#9aa6d8", dmg: 1.9, price: 70,
    desc: "3번째 충돌마다 번개가 무작위 페그 3개를 때린다.", special: "storm" },
  { id: "magnet", name: "인력 구슬", icon: "ball_magnet", color: "#ff8a7a", dmg: 1.7, price: 60,
    desc: "가까운 페그 쪽으로 구슬이 휘어진다. 빗나가는 샷을 잡아준다.", special: "magnet" }
];
BB.BALL = {};
BB.BALLS.forEach(b => BB.BALL[b.id] = b);

/* ------------------------------------------------------------ 유물 */
BB.RELICS = [
  { id: "r_heart", name: "생명의 심장", icon: "r_heart", desc: "최대 체력 +14 (즉시 회복).", fx: { maxHp: 14 }, price: 80 },
  { id: "r_sword", name: "전사의 검", icon: "r_sword", desc: "모든 피해 +18%.", fx: { dmgMul: 0.18 }, price: 90 },
  { id: "r_star", name: "별의 파편", icon: "r_star", desc: "황금 별의 위력 배율 +1.0.", fx: { critAdd: 1.0 }, price: 85 },
  { id: "r_feather", name: "질풍 깃털", icon: "r_feather", desc: "구슬 발사 속도 +18%.", fx: { speedMul: 0.18 }, price: 70 },
  { id: "r_crystal", name: "수정 렌즈", icon: "r_crystal", desc: "구슬 슬롯 +1.", fx: { slot: 1 }, price: 110 },
  { id: "r_bomb", name: "화약 심지", icon: "r_bomb", desc: "폭탄 페그의 폭발 피해 2배.", fx: { bombMul: 2 }, price: 70 },
  { id: "r_eye", name: "감시자의 눈", icon: "r_eye", desc: "모든 적의 공격력 -1.", fx: { atkDown: 1 }, price: 80 },
  { id: "r_clover", name: "네잎클로버", icon: "r_clover", desc: "골드 획득 +30%.", fx: { goldMul: 0.3 }, price: 65 },
  { id: "r_bell", name: "은빛 종", icon: "r_bell", desc: "매 샷 시작 시 방어막 +2.", fx: { shotShield: 2 }, price: 75 },
  { id: "r_book", name: "비전 서", icon: "r_book", desc: "모든 페그의 위력 +0.6.", fx: { pegBonus: 0.6 }, price: 90 },
  { id: "r_key", name: "황금 열쇠", icon: "r_key", desc: "상점 가격 -20%.", fx: { priceMul: -0.2 }, price: 60 },
  { id: "r_horn", name: "사냥 뿔피리", icon: "r_horn", desc: "정예·보스에게 주는 피해 +25%.", fx: { eliteMul: 0.25 }, price: 80 },
  { id: "r_hourglass", name: "모래시계", icon: "r_hourglass", desc: "모든 적의 첫 행동이 1턴 늦어진다.", fx: { firstDelay: 1 }, price: 75 },
  { id: "r_compass", name: "예측 나침반", icon: "r_compass", desc: "조준선이 첫 반사 뒤 한 번 더 이어진다.", fx: { predict: 1 }, price: 65 },
  { id: "r_moon", name: "초승달", icon: "r_moon", desc: "장착한 모든 구슬을 1강화한다(최대 3).", fx: { allLv: 1 }, price: 120 },
  { id: "r_sun", name: "태양 문장", icon: "r_sun", desc: "한 샷 위력이 25 이상이면 피해 +12%.", fx: { bigShot: 0.12 }, price: 75 },
  { id: "r_wheel", name: "톱니바퀴", icon: "r_wheel", desc: "장애물·범퍼 충돌 위력 +3.", fx: { obstacleDmg: 3 }, price: 70 },
  { id: "r_skull", name: "해골 술잔", icon: "r_skull", desc: "적을 쓰러뜨릴 때마다 체력 +7.", fx: { killHeal: 7 }, price: 80 },
  { id: "r_ring", name: "수정 반지", icon: "r_ring", desc: "매 샷이 끝날 때 방어막 2를 유지한다.", fx: { shieldKeep: 2 }, price: 85 },
  { id: "r_potion", name: "연금 비약", icon: "r_potion", desc: "전투를 시작할 때마다 체력 +8.", fx: { battleHeal: 8 }, price: 70 },
  { id: "r_scale", name: "정의의 저울", icon: "r_scale", desc: "적 체력이 50% 이상이면 피해 +15%.", fx: { highHp: 0.15 }, price: 80 },
  { id: "r_leaf", name: "새잎", icon: "r_leaf", desc: "모닥불 회복량 +50%.", fx: { campMul: 0.5 }, price: 55 },
  { id: "r_anchor", name: "심연의 닻", icon: "r_anchor", desc: "보스전 시작 시 방어막 +6.", fx: { bossShield: 6 }, price: 75 },
  { id: "r_coin", name: "금화 주머니", icon: "r_coin", desc: "시작 골드 +60.", fx: { startGold: 60 }, price: 70 },
  { id: "r_seal", name: "황금 별 인장", icon: "r_seal", desc: "보드마다 황금 별이 2개 더 나타난다.", fx: { critPlus: 2 }, price: 85 },
  { id: "r_anvil", name: "모루 조각", icon: "r_anvil", desc: "범퍼·막대·슬링샷에 부딪힐 때마다 주변 페그 1개가 부서진다.", fx: { obstacleBreak: 1 }, price: 80 },
  { id: "r_grail", name: "수호의 성배", icon: "r_grail", desc: "방어막이 피해를 막을 때마다 골드 +3.", fx: { shieldGold: 3 }, price: 80 },
  { id: "r_tempest", name: "폭풍의 눈", icon: "r_tempest", desc: "10콤보마다 모든 적에게 3 피해.", fx: { comboBolt: 3 }, price: 85 },
  { id: "r_sand", name: "시간의 모래", icon: "r_sand", desc: "샷이 끝날 때 25% 확률로 모든 적의 행동이 1샷 늦춰진다.", fx: { delayChance: 0.25 }, price: 75 },
  { id: "r_spectrum", name: "분광 렌즈", icon: "r_spectrum", desc: "특수 페그(별·폭탄·보석) 위력 +40%.", fx: { specialMul: 0.4 }, price: 90 }
];
BB.RELIC = {};
BB.RELICS.forEach(r => BB.RELIC[r.id] = r);

/* ------------------------------------------------------------ 몬스터 */
BB.ENEMIES = {
  slime: { name: "끈적 슬라임", sprite: "m_slime", hp: 150, atk: 3, every: 4, size: 1.0 },
  bat: { name: "동굴 박쥐", sprite: "m_bat", hp: 135, atk: 4, every: 4, size: 0.9 },
  mushroom: { name: "포자 버섯", sprite: "m_mushroom", hp: 160, atk: 3, every: 4, size: 1.0 },
  crab: { name: "수정 게", sprite: "m_crab", hp: 175, atk: 4, every: 4, size: 1.0 },
  rat: { name: "톱니 쥐", sprite: "m_rat", hp: 300, atk: 5, every: 4, size: 1.0 },
  clockknight: { name: "태엽 기사", sprite: "m_clockknight", hp: 340, atk: 5, every: 4, size: 1.05 },
  mimic: { name: "마법 책 미믹", sprite: "m_mimic", hp: 360, atk: 6, every: 4, size: 1.05 },
  wisp: { name: "촛불 위습", sprite: "m_wisp", hp: 260, atk: 6, every: 4, size: 1.0 },
  toad: { name: "용암 두꺼비", sprite: "m_toad", hp: 500, atk: 7, every: 4, size: 1.1 },
  imp: { name: "마그마 임프", sprite: "m_imp", hp: 460, atk: 8, every: 4, size: 1.0 },
  hound: { name: "재의 사냥개", sprite: "m_hound", hp: 540, atk: 9, every: 4, size: 1.1 },
  golem: { name: "철벽 골렘", sprite: "m_golem", hp: 620, atk: 8, every: 4, size: 1.15 },
  wraith: { name: "심연 망령", sprite: "m_wraith", hp: 500, atk: 10, every: 4, size: 1.05 },

  // elites
  crab_king: { name: "수정 게 왕", sprite: "m_crab", hp: 620, atk: 6, every: 4, size: 1.3, elite: true, tint: "#8fe8ff" },
  clock_warden: { name: "태엽 파수꾼", sprite: "m_clockknight", hp: 860, atk: 7, every: 4, size: 1.28, elite: true, tint: "#ffcf4d" },
  ash_titan: { name: "재의 거인", sprite: "m_golem", hp: 1100, atk: 10, every: 4, size: 1.32, elite: true, tint: "#ff8a4d" },

  // bosses
  queen: { name: "수정 여왕", sprite: "b_queen", hp: 1200, atk: 8, every: 3, size: 1.5, boss: true, gimmick: "crystal" },
  titan: { name: "태엽 거인", sprite: "b_titan", hp: 1700, atk: 10, every: 4, size: 1.5, boss: true, gimmick: "rotate" },
  dragon: { name: "심연의 용", sprite: "b_dragon", hp: 2300, atk: 13, every: 3, size: 1.55, boss: true, gimmick: "lava" }
};

/* ------------------------------------------------------------ 구역별 전투 편성 */
BB.ZONE_PLAN = [
  { // 1 수정 동굴
    normal: ["slime", "bat", "mushroom", "crab"],
    elite: "crab_king", boss: "queen",
    waves: [["slime", "bat"], ["mushroom", "slime"], ["bat", "crab"], ["crab", "mushroom", "slime"]],
    hpScale: 0.85
  },
  { // 2 시계탑 유적
    normal: ["rat", "clockknight", "mimic", "wisp"],
    elite: "clock_warden", boss: "titan",
    waves: [["rat", "wisp"], ["clockknight", "rat"], ["mimic", "wisp"], ["clockknight", "rat", "mimic"]],
    hpScale: 0.85
  },
  { // 3 심연 용광로
    normal: ["toad", "imp", "hound", "golem", "wraith"],
    elite: "ash_titan", boss: "dragon",
    waves: [["toad", "imp"], ["hound", "imp"], ["golem", "toad"], ["wraith", "hound", "imp"]],
    hpScale: 0.85
  }
];

/* ------------------------------------------------------------ 보드 패턴 */
BB.BOARD_PATTERNS = ["arch", "diamond", "grid", "wave", "spiral", "cross", "twin"];

/* ------------------------------------------------------------ 사건 */
BB.EVENTS = [
  {
    id: "spring", title: "빛나는 샘", art: "bg_cave",
    text: "수정 틈에서 은은한 빛이 새어 나오는 샘을 발견했다. 물결이 별처럼 반짝인다.",
    choices: [
      { label: "물을 마신다", hint: "체력 14 회복", run: g => { BB.heal(g, 14); return "몸속이 따뜻해진다. 체력 +14"; } },
      { label: "병에 담아 간다", hint: "골드 +24", run: g => { BB.gainGold(g, 24); return "샘물이 금빛으로 굳었다. 골드 +24"; } }
    ]
  },
  {
    id: "altar", title: "낡은 제단", art: "bg_clock",
    text: "무너진 제단 위에 낡은 손때가 묻은 홈이 있다. 무언가를 바치면 답이 올 것 같다.",
    choices: [
      { label: "구슬을 바친다", hint: "무작위 구슬 1개 강화", run: g => { const r = BB.upgradeRandomBall(g); return r ? r + " 강화!" : "바칠 구슬이 없어 아무 일도 없었다."; } },
      { label: "골드를 바친다", hint: "골드 -25, 유물 획득", run: g => { if (g.gold < 25) return "골드가 부족했다."; g.gold -= 25; const r = BB.grantRandomRelic(g); return r ? "유물 획득: " + r.name : "제단이 조용하다."; } }
    ]
  },
  {
    id: "ghost", title: "유령 상인", art: "bg_shop",
    text: "반쯤 투명한 상인이 낡은 상자를 내민다. \"이것만 사 가면 길이 편해질 거야…\"",
    choices: [
      { label: "유물을 산다 (40골드)", hint: "유물 1개", run: g => { if (g.gold < 40) return "골드가 부족했다."; g.gold -= 40; const r = BB.grantRandomRelic(g); return r ? "유물 획득: " + r.name : "상자가 비어 있었다."; } },
      { label: "지나간다", hint: "아무 일 없음", run: g => "상인이 흐릿하게 웃으며 사라졌다." }
    ]
  },
  {
    id: "trap", title: "숨겨진 함정", art: "bg_forge",
    text: "발밑에서 철컥, 하는 소리가 났다. 바닥의 홈이 방금 움직였다.",
    choices: [
      { label: "몸을 던져 돌파한다", hint: "체력 -8, 골드 +32", run: g => { BB.damage(g, 8); BB.gainGold(g, 32); return "가시가 스쳤지만 보물을 챙겼다. 체력 -8, 골드 +32"; } },
      { label: "벽을 짚고 지나간다", hint: "체력 -3", run: g => { BB.damage(g, 3); return "살짝 긁혔다. 체력 -3"; } }
    ]
  },
  {
    id: "mirror", title: "수정 거울", art: "bg_cave",
    text: "거울 속의 내가 한 박자 늦게 웃는다. 손을 대자 구슬 하나가 두 개로 늘어난다.",
    choices: [
      { label: "구슬을 복제한다", hint: "체력 -6, 랜덤 구슬 획득", run: g => { BB.damage(g, 6); const b = BB.grantRandomBall(g); return b ? "거울이 구슬을 토해냈다: " + b.name : "체력만 잃었다."; } },
      { label: "거울을 깬다", hint: "골드 +18", run: g => { BB.gainGold(g, 18); return "파편이 금화로 변했다. 골드 +18"; } }
    ]
  },
  {
    id: "camp", title: "남은 모닥불", art: "bg_camp",
    text: "아직 온기가 남은 모닥불 자리. 누군가 여기서 쉬어 간 흔적이 있다.",
    choices: [
      { label: "잠시 쉰다", hint: "체력 12 회복", run: g => { BB.heal(g, 12); return "따뜻해졌다. 체력 +12"; } },
      { label: "불씨를 챙긴다", hint: "최대 체력 +5", run: g => { g.maxHp += 5; g.hp += 5; return "불씨가 심장에 자리 잡았다. 최대 체력 +5"; } }
    ]
  },
  {
    id: "library", title: "고대 도서관", art: "bg_clock",
    text: "먼지 쌓인 책장 사이로 별자리 지도가 펼쳐져 있다. 책 한 권이 스스로 넘어간다.",
    choices: [
      { label: "책을 읽는다", hint: "유물 1개, 골드 -30", run: g => { if (g.gold < 30) return "골드가 부족해 책을 덮었다."; g.gold -= 30; const r = BB.grantRandomRelic(g); return r ? "지식이 유물이 되었다: " + r.name : "아무것도 남지 않았다."; } },
      { label: "지도를 베낀다", hint: "다음 상점 가격 -15%", run: g => { g.buffs.discount = 0.15; return "지도가 머릿속에 새겨졌다. 다음 상점 -15%"; } }
    ]
  },
  {
    id: "soul", title: "갇힌 영혼", art: "bg_forge",
    text: "벽에 박힌 수정 안에서 작은 영혼이 손을 흔든다. \"데려가 줘…\"",
    choices: [
      { label: "수정을 깨서 풀어준다", hint: "체력 6 회복, 골드 +14", run: g => { BB.heal(g, 6); BB.gainGold(g, 14); return "영혼이 고맙다며 빛이 되었다. 체력 +6, 골드 +14"; } },
      { label: "그냥 간다", hint: "아무 일 없음", run: g => "뒤에서 작은 한숨이 들렸다." }
    ]
  },
  {
    id: "gambler", title: "도박꾼의 탁자", art: "bg_shop",
    text: "낯익은 도박꾼이 주사위 두 개를 굴린다. \"30골드면 두 배로 돌려주지.\"",
    choices: [
      { label: "30골드를 건다", hint: "50% 확률로 60골드", run: g => { if (g.gold < 30) return "골드가 부족했다."; g.gold -= 30; if (Math.random() < 0.5) { BB.gainGold(g, 60); return "주사위가 6, 6! 골드 +60"; } return "주사위가 1, 2. 30골드를 잃었다."; } },
      { label: "구경만 한다", hint: "아무 일 없음", run: g => "도박꾼이 어깨를 으쓱했다." }
    ]
  },
  {
    id: "bag", title: "버려진 가방", art: "bg_cave",
    text: "모험가의 것으로 보이는 가방이 돌무더기 옆에 놓여 있다. 주인은 보이지 않는다.",
    choices: [
      { label: "가방을 연다", hint: "랜덤 구슬 1개", run: g => { const b = BB.grantRandomBall(g); return b ? "구슬을 얻었다: " + b.name : "가방은 비어 있었다."; } },
      { label: "돈만 챙긴다", hint: "골드 +28", run: g => { BB.gainGold(g, 28); return "골드 +28"; } }
    ]
  },
  {
    id: "lava", title: "용암 웅덩이", art: "bg_forge",
    text: "길이 끊겼다. 아래로 용암이 느리게 흐른다. 반대편에 무언가 반짝인다.",
    choices: [
      { label: "뛰어넘는다", hint: "체력 -7, 다음 전투 위력 +20%", run: g => { BB.damage(g, 7); g.buffs.nextPower = 0.2; return "화상을 입었지만 집중력이 올랐다. 체력 -7, 다음 전투 +20%"; } },
      { label: "돌아간다", hint: "아무 일 없음", run: g => "안전한 길로 돌아갔다." }
    ]
  },
  {
    id: "clock", title: "멈춘 태엽", art: "bg_clock",
    text: "거대한 태엽이 덜컹거리며 멈춰 있다. 톱니에 손을 대자 시간이 흔들린다.",
    choices: [
      { label: "태엽을 감는다", hint: "다음 전투 적 공격 -2", run: g => { g.buffs.nextAtkDown = 2; return "시간이 느려졌다. 다음 전투 적 공격 -2"; } },
      { label: "톱니를 챙긴다", hint: "골드 +22", run: g => { BB.gainGold(g, 22); return "톱니가 금화로 변했다. 골드 +22"; } }
    ]
  },
  {
    id: "library2", title: "무너진 도서관", art: "bg_library",
    text: "책장이 무너져 길을 막았다. 젖은 책장 사이에서 별자리 지도 한 장이 빛난다.",
    choices: [
      { label: "지도를 읽는다", hint: "무작위 구슬 1개 강화", run: g => { const r = BB.upgradeRandomBall(g); return r ? r + " 강화!" : "읽을 것이 없었다."; } },
      { label: "책을 태워 길을 연다", hint: "체력 -5, 골드 +36", run: g => { BB.damage(g, 5); BB.gainGold(g, 36); return "연기에 기침하며 지나갔다. 체력 -5, 골드 +36"; } }
    ]
  },
  {
    id: "lake", title: "별빛 호수", art: "bg_lake",
    text: "잔잔한 호수 위로 별이 떠 있다. 물속에서 무언가가 반짝이며 손짓한다.",
    choices: [
      { label: "물을 마신다", hint: "최대 체력 40% 회복", run: g => { const n = Math.round(g.maxHp * 0.4); BB.heal(g, n); return "별빛이 몸을 채웠다. 체력 +" + n; } },
      { label: "물속으로 들어간다", hint: "체력 -6, 최대 체력 +8", run: g => { BB.damage(g, 6); g.maxHp += 8; g.hp += 8; return "차가운 빛이 심장을 감쌌다. 체력 -6, 최대 체력 +8"; } }
    ]
  },
  {
    id: "arena", title: "심연의 투기장", art: "bg_arena",
    text: "둥근 투기장에 관중의 환호가 메아리친다. 주최자가 다음 상대를 기다린다.",
    choices: [
      { label: "싸운다", hint: "다음 전투 위력 +25%", run: g => { g.buffs.nextPower = 0.25; return "몸이 달아올랐다. 다음 전투 위력 +25%"; } },
      { label: "판돈을 건다 (25골드)", hint: "50% 확률로 50골드", run: g => { if (g.gold < 25) return "골드가 부족했다."; g.gold -= 25; if (Math.random() < 0.5) { BB.gainGold(g, 50); return "관중이 열광했다. 골드 +50"; } return "상대가 더 강했다. 25골드를 잃었다."; } }
    ]
  },
  {
    id: "vending", title: "수상한 자판기", art: "bg_shop",
    text: "먼지 쌓인 자판기가 덜컹거린다. 동전을 넣으라는 낡은 손글씨가 붙어 있다.",
    choices: [
      { label: "20골드를 넣는다", hint: "유물 1개", run: g => { if (g.gold < 20) return "골드가 부족했다."; g.gold -= 20; const r = BB.grantRandomRelic(g); return r ? "자판기가 유물을 토해냈다: " + r.name : "아무것도 나오지 않았다."; } },
      { label: "발로 찬다", hint: "골드 +14", run: g => { BB.gainGold(g, 14); return "동전이 쏟아졌다. 골드 +14"; } }
    ]
  }
];

/* ------------------------------------------------------------ 승천 */
BB.ASC = [
  { lv: 0, name: "첫 걸음", desc: "평범한 던전." },
  { lv: 1, name: "옅은 어둠", desc: "적 체력 +12%." , hp: 0.12 },
  { lv: 2, name: "깊어지는 어둠", desc: "적 체력 +12%, 시작 체력 -8.", hp: 0.12, startHp: -8 },
  { lv: 3, name: "탐욕의 길", desc: "적 체력 +16%, 상점 가격 +20%.", hp: 0.16, price: 0.2 },
  { lv: 4, name: "정예의 시대", desc: "적 체력 +16%, 적 공격 +1, 정예 등장.", hp: 0.16, atk: 1, elite: true },
  { lv: 5, name: "심연의 끝", desc: "적 체력 +24%, 적 공격 +1, 보스 체력 +20%.", hp: 0.24, atk: 1, bossHp: 0.2 }
];

/* ------------------------------------------------------------ 코덱스용 설명 */
BB.TIPS = [
  "화면 아래에서 위로 드래그하면 점선 궤적이 나타나요. 손을 떼면 구슬이 날아가요.",
  "구슬이 바닥으로 떨어지면, 모은 위력만큼 영웅이 적에게 기술을 날려요.",
  "적 머리 위 숫자는 '몇 샷 뒤에 공격하는지'예요. 그 전에 쓰러뜨리세요.",
  "황금 별을 맞히면 이번 샷 위력이 2배!",
  "에메랄드 페그는 부서진 페그를 전부 되살려요.",
  "폭탄 통은 두 번 맞히면 터져서 주변 페그와 적을 함께 때려요.",
  "불·얼음·번개 속성 페그를 한 샷에 3개 맞히면 속성 시너지가 터져요.",
  "가속 링을 통과하면 구슬이 빨라지고 위력이 붙어요.",
  "3구역 보스를 넘으면 끝없는 심연이 이어져요. 층마다 적이 강해져요."
];
