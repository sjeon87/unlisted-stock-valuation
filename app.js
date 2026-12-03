/*
 * Unlisted stock valuation calculator.
 * Method: supplementary valuation of the Korean Inheritance and Gift Tax Act
 * (Enforcement Decree Art. 54-56, 59, Act Art. 63).
 * The page is static. All calculation runs in the browser.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------------
  const GOODWILL_RATE = 0.10;      // Rate for the goodwill excess-profit formula.
  const GOODWILL_YEARS = 5;        // Goodwill duration in years.
  const NAV_FLOOR = 0.80;          // Lower limit: 80% of the net asset value.
  const PREMIUM = 0.20;            // Premium for largest-shareholder shares.
  const STORAGE_KEY = 'unlisted-stock-valuation:v1';
  const ANNUITY = (1 - Math.pow(1 + GOODWILL_RATE, -GOODWILL_YEARS)) / GOODWILL_RATE; // 3.7908

  // ---------------------------------------------------------------------------
  // Tooltip content: meaning, how to find the value, and the legal source.
  // ---------------------------------------------------------------------------
  const L = (label, law, art) => ({ label, url: 'https://www.law.go.kr/법령/' + law + (art ? '/' + art : '') });
  const W = (label, url) => ({ label, url });
  const SRC = {
    act60: L('상증법 제60조 (평가의 원칙)', '상속세및증여세법', '제60조'),
    act63: L('상증법 제63조 (유가증권 등의 평가)', '상속세및증여세법', '제63조'),
    dec19: L('상증법 시행령 제19조 (최대주주등의 정의)', '상속세및증여세법시행령', '제19조'),
    dec2_2: L('상증법 시행령 제2조의2 (특수관계인)', '상속세및증여세법시행령', '제2조의2'),
    dec24: L('상증법 시행령 제24조 (증여재산의 취득시기)', '상속세및증여세법시행령', '제24조'),
    dec49: L('상증법 시행령 제49조 (평가의 원칙 등)', '상속세및증여세법시행령', '제49조'),
    dec53: L('상증법 시행령 제53조 (코스닥상장주식 등의 평가 등)', '상속세및증여세법시행령', '제53조'),
    dec54: L('상증법 시행령 제54조 (비상장주식등의 평가)', '상속세및증여세법시행령', '제54조'),
    dec55: L('상증법 시행령 제55조 (순자산가액의 계산방법)', '상속세및증여세법시행령', '제55조'),
    dec56: L('상증법 시행령 제56조 (1주당 최근 3년간의 순손익액의 계산방법)', '상속세및증여세법시행령', '제56조'),
    dec59: L('상증법 시행령 제59조 (무체재산권의 평가)', '상속세및증여세법시행령', '제59조'),
    rule17: L('상증법 시행규칙 제17조 (비상장주식의 평가)', '상속세및증여세법시행규칙', '제17조'),
    rule17_2: L('상증법 시행규칙 제17조의2 (순자산가액의 계산)', '상속세및증여세법시행규칙', '제17조의2'),
    rule17_3: L('상증법 시행규칙 제17조의3 (1주당 추정이익의 산정 등)', '상속세및증여세법시행규칙', '제17조의3'),
    pit94: L('소득세법 제94조 (양도소득의 범위)', '소득세법', '제94조'),
    pitd158: L('소득세법 시행령 제158조 (주식등의 양도로 보는 부동산과다보유법인)', '소득세법시행령', '제158조'),
    cit: L('법인세법 (각 사업연도 소득)', '법인세법', '제14조'),
    hometax: W('홈택스 (법인세 신고서·사업자 상태 조회)', 'https://www.hometax.go.kr'),
    iros: W('대법원 인터넷등기소 (법인 등기사항증명서)', 'https://www.iros.go.kr'),
    dart: W('DART 전자공시 (감사보고서)', 'https://dart.fss.or.kr'),
    realty: W('부동산공시가격알리미 (개별공시지가·주택가격)', 'https://www.realtyprice.kr'),
    sminfo: W('중소기업현황정보시스템 (중소기업 확인서)', 'https://sminfo.mss.go.kr'),
    mme: W('중견기업정보마루 (중견기업 확인서)', 'https://www.mme.or.kr'),
    taxlaw: W('국세법령정보시스템 (예규·판례 검색)', 'https://taxlaw.nts.go.kr'),
  };

  const TIPS = {
    companyName: {
      title: '법인명',
      meaning: '평가 대상 비상장법인의 상호입니다. 계산에는 쓰이지 않고, 결과 화면과 인쇄물에 표시됩니다.',
      how: ['사업자등록증의 법인명(단체명)', '법인 등기사항전부증명서의 상호'],
      src: [SRC.iros],
    },
    valuationDate: {
      title: '평가기준일',
      meaning: '주식 가치를 평가하는 기준 날짜입니다. 상속은 상속개시일(피상속인 사망일), 증여는 증여일(증여재산 취득일)입니다. 이 날짜 이전에 끝난 최근 3개 사업연도가 순손익가치 계산 대상이 됩니다.',
      how: ['상속: 가족관계증명서·기본증명서의 사망일', '증여: 증여계약서, 주주명부의 명의개서일 등', '입력하면 표의 사업연도 열에 연도(12월 결산 가정)가 표시됩니다.'],
      src: [SRC.act60, SRC.dec24],
    },
    sharesOutstanding: {
      title: '발행주식총수 (평가기준일 현재)',
      meaning: '평가기준일 현재 법인이 발행한 주식의 총수입니다. 1주당 순자산가치의 분모가 되고, 사업연도별 주식수를 비워 두면 1주당 순손익액의 분모로도 쓰입니다.',
      how: [
        '법인 등기사항전부증명서의 "발행주식의 총수와 그 종류 및 각각의 수"',
        '주주명부, 법인세 신고 때 낸 "주식등변동상황명세서"',
        '자기주식이 있으면 보유 목적(소각 예정 여부 등)에 따라 처리가 달라질 수 있으므로 세무 전문가와 확인하세요.',
      ],
      src: [SRC.dec54, SRC.iros, SRC.hometax],
    },
    sharesHeld: {
      title: '평가대상 주식수',
      meaning: '상속·증여·양도 등으로 평가하려는 주식의 수입니다. 1주당 최종 평가액에 곱해 총 평가액을 계산합니다.',
      how: ['증여계약서, 상속재산 목록', '주주명부, 주식등변동상황명세서의 주주별 보유 주식수'],
      src: [SRC.hometax],
    },
    marketPrice: {
      title: '시가 (1주당, 선택)',
      meaning: '상증법은 시가 평가가 원칙입니다. 평가기간(상속: 평가기준일 전후 6개월, 증여: 전 6개월~후 3개월) 안에 불특정 다수 사이에서 거래된 매매사례가액, 수용·경매·공매가액 등이 있으면 그 값이 시가가 됩니다. 값을 입력하면 보충적 평가액 대신 이 값에 할증을 적용합니다.',
      how: [
        '평가대상 법인 주식의 실제 거래 계약서(특수관계인 사이 거래 등 객관적이지 않은 거래는 제외)',
        '비상장주식은 감정가액을 시가로 인정하지 않습니다.',
        '거래 주식의 액면가 합계가 발행주식 액면총액의 1%와 3억 원 중 적은 금액에 못 미치면 시가로 보지 않습니다.',
        '판단이 어렵다면 비워 두고 보충적 평가방법으로 계산하세요.',
      ],
      src: [SRC.act60, SRC.dec49],
    },
    totalAssets: {
      title: '자산총액 (유형 판정용)',
      meaning: '부동산과다보유법인(부동산 등 비율 50% 이상)과 순자산가치 단독평가 대상(부동산 등 또는 주식등 비율 80% 이상)을 판정할 때 분모가 되는 자산총액입니다.',
      how: [
        '평가기준일 현재 재무상태표 자산총계(장부가액)를 기준으로 합니다.',
        '토지·건물은 기준시가와 장부가액 중 큰 금액을 씁니다.',
        '개발비, 사용수익기부자산가액은 자산총액에서 뺍니다.',
        '평가기준일 전 1년 안에 차입금·증자로 늘어난 현금·금융재산·대여금은 자산총액에서 뺍니다.',
        '주식등 비율의 판정 기준(장부가액 또는 상증법 평가액)은 해석에 따라 다를 수 있으므로 확인하세요.',
      ],
      src: [SRC.dec54, SRC.pit94, SRC.pitd158],
    },
    realEstateAssets: {
      title: '부동산 등 가액',
      meaning: '토지, 건물, 부동산에 관한 권리(부동산을 취득할 수 있는 권리, 지상권, 전세권, 등기된 부동산임차권)의 가액 합계입니다. 다른 부동산과다보유법인의 주식을 보유하면 "그 주식가액 × 그 법인의 부동산 등 비율"도 더합니다.',
      how: [
        '재무상태표·유형자산 명세의 토지, 건물, 구축물, 건설중인자산 등',
        '토지 기준시가: 부동산공시가격알리미의 개별공시지가 × 면적',
        '건물 기준시가: 홈택스 기준시가 조회(오피스텔·상업용 건물 등) 또는 국세청 고시 계산 방식',
        '기준시가와 장부가액 중 큰 금액을 씁니다.',
      ],
      src: [SRC.pit94, SRC.pitd158, SRC.realty, SRC.hometax],
    },
    stockAssets: {
      title: '보유 주식등 가액',
      meaning: '평가대상 법인이 보유한 다른 법인의 주식·출자지분의 가액 합계입니다. 자산총액의 80% 이상이면 순자산가치로만 평가합니다(지주회사형 법인).',
      how: [
        '재무상태표·주석의 투자주식, 지분법적용투자주식, 기타포괄손익-공정가치측정금융자산 중 지분증권, 출자금',
        '보유 주식도 상증법에 따라 평가한 가액을 기준으로 판정하는 것이 일반적입니다.',
      ],
      src: [SRC.dec54],
    },
    navOnlyReasons: {
      title: '순자산가치로만 평가하는 경우',
      meaning: '아래 사유 중 하나에 해당하면 순손익가치를 쓰지 않고 1주당 순자산가치만으로 평가합니다. 이때 80% 하한은 적용하지 않습니다.',
      how: [
        '청산절차 진행 중 또는 사업자의 사망 등으로 사업 계속이 곤란한 법인',
        '사업개시 전, 사업개시 후 3년 미만, 휴업·폐업 중인 법인',
        '부동산 등 비율 80% 이상 법인 (위 비율로 자동 판정)',
        '주식등 비율 80% 이상 법인 (위 비율로 자동 판정)',
        '정관상 존속기한이 확정되어 있고 잔여 존속기한이 3년 이내인 법인',
      ],
      src: [SRC.dec54],
    },
    flagLiquidation: {
      title: '청산절차 진행 중 등',
      meaning: '상속세·증여세 신고기한 안에 청산절차가 진행 중이거나, 사업자의 사망 등으로 사업을 계속하기 어렵다고 인정되는 법인입니다.',
      how: ['법인 등기사항전부증명서의 해산·청산인 선임 등기', '주주총회 해산 결의 의사록'],
      src: [SRC.dec54, SRC.iros],
    },
    flagStartup: {
      title: '사업개시 전 또는 3년 미만 법인',
      meaning: '평가기준일 현재 사업을 시작하지 않았거나, 사업개시 후 3년이 지나지 않은 법인입니다. 적격분할·적격물적분할로 신설된 법인은 분할 전 같은 사업부문의 사업개시일부터 기간을 셉니다.',
      how: ['사업자등록증의 개업연월일', '홈택스 사업자등록 정보, 법인세 신고 이력'],
      src: [SRC.dec54, SRC.hometax],
    },
    flagSuspended: {
      title: '휴업·폐업 중인 법인',
      meaning: '평가기준일 현재 휴업 또는 폐업 상태인 법인입니다.',
      how: ['홈택스 > 사업자 상태 조회(휴·폐업 여부)', '휴업·폐업 신고서'],
      src: [SRC.dec54, SRC.hometax],
    },
    flagLifespan: {
      title: '잔여 존속기한 3년 이내 법인',
      meaning: '설립 때 정관에 존속기한을 정한 법인으로, 평가기준일 현재 남은 존속기한이 3년 이내인 법인입니다.',
      how: ['정관의 존립기간(존속기한) 조항', '법인 등기사항전부증명서의 "존립기간" 란'],
      src: [SRC.dec54, SRC.iros],
    },
    typeOverride: {
      title: '법인 유형 직접 지정',
      meaning: '보통은 "자동 판정"을 쓰세요. 자동 판정은 위 비율과 체크 항목으로 일반법인(3:2), 부동산과다보유법인(2:3), 순자산가치 단독평가를 고릅니다. 비율 계산에 필요한 값이 없거나 별도 판단이 있으면 직접 지정합니다.',
      how: ['부동산 등 비율 50% 이상 → 부동산과다보유법인', '부동산 등 또는 주식등 비율 80% 이상 → 순자산가치 단독평가'],
      src: [SRC.dec54],
    },
    income: {
      title: '각 사업연도 소득금액',
      meaning: '법인세법에 따라 계산한 해당 사업연도의 소득금액입니다(결손이면 음수). 이월결손금을 빼기 전 금액이며, 순손익액 계산의 출발점입니다.',
      how: [
        '「법인세 과세표준 및 세액조정계산서」(법인세법 시행규칙 별지 제3호 서식)의 ⑩⑦ "각 사업연도 소득금액" 란',
        '홈택스 > 신고/납부 > 세금신고 > 법인세 > 신고내역 조회, 또는 담당 세무대리인에게 요청',
        '평가기준일 이전에 끝난 사업연도를 최근 연도부터 입력합니다.',
      ],
      src: [SRC.dec56, SRC.cit, SRC.hometax],
    },
    addItems: {
      title: '(+) 가산 항목 합계',
      meaning: '각 사업연도 소득금액에 더하는 항목의 합계입니다.',
      how: [
        '국세·지방세 과오납금의 환급금 이자 (소득금액조정합계표의 익금불산입 내역)',
        '수입배당금액 중 익금불산입액 (수입배당금액명세서)',
        '기부금 한도초과액 중 이월되어 손금에 산입한 금액 (기부금조정명세서)',
        '그 밖에 시행령 제56조 제4항에 정한 가산 항목',
        '평가기준일 전 3년 안에 유상증자가 있으면 "증자 금액 × 10%"를 그 이전 사업연도 순손익액에 더하는 조정이 필요할 수 있습니다(시행령 제56조).',
      ],
      src: [SRC.dec56, SRC.rule17_3],
    },
    subItems: {
      title: '(−) 차감 항목 합계',
      meaning: '각 사업연도 소득금액에서 빼는 항목의 합계입니다. 양수로 입력하세요.',
      how: [
        '해당 사업연도 법인세 총결정세액, 법인지방소득세, 농어촌특별세 (세액조정계산서·지방소득세 신고서)',
        '벌금·과료·과태료·가산금·강제징수비, 손금불산입 공과금',
        '업무무관자산 관련 지급이자 등 손금불산입액',
        '기업업무추진비(접대비)·기부금 한도초과액, 과다경비 등 각종 손금불산입액 (기업업무추진비조정명세서, 기부금조정명세서)',
        '징벌적 손해배상금 손금불산입액',
        '감가상각비 시인부족액 등 시행령·시행규칙에 정한 차감 항목 (감가상각비조정명세서합계표)',
        '평가기준일 전 3년 안에 유상감자가 있으면 "감자 금액 × 10%"를 빼는 조정이 필요할 수 있습니다.',
      ],
      src: [SRC.dec56, SRC.rule17_3],
    },
    netIncome: {
      title: '순손익액 (자동 계산)',
      meaning: '순손익액 = 각 사업연도 소득금액 + 가산 항목 − 차감 항목. 사업연도별 순손익액을 그 사업연도말 발행주식총수로 나눠 1주당 순손익액을 구합니다.',
      how: ['영업권 계산에는 1주당 금액이 아니라 법인 전체 순손익액의 가중평균(3:2:1)을 씁니다.'],
      src: [SRC.dec56],
    },
    yearShares: {
      title: '사업연도말 발행주식총수',
      meaning: '각 사업연도 종료일 현재 발행주식총수입니다. 비워 두면 평가기준일 현재 발행주식총수를 씁니다.',
      how: [
        '해당 연도 법인세 신고 때 낸 주식등변동상황명세서',
        '법인 등기사항전부증명서의 변경 이력',
        '평가기준일 전 3년 안에 무상증자·무상감자가 있으면 "사업연도말 주식수 × (증자·감자 후 주식수 ÷ 증자·감자 전 주식수)"로 환산한 값을 입력하세요.',
      ],
      src: [SRC.dec56],
    },
    capRate: {
      title: '순손익가치환원율',
      meaning: '1주당 가중평균 순손익액을 가치로 바꾸는 이율입니다. 기획재정부령(상증법 시행규칙 제17조)으로 10%를 정하고 있습니다. 법령이 바뀌지 않았다면 10을 그대로 두세요.',
      how: ['비워 두면 10%를 적용합니다.'],
      src: [SRC.dec54, SRC.rule17],
    },
    useEstimated: {
      title: '1주당 추정이익 사용',
      meaning: '일시적·우발적 사건(합병, 증자·감자, 주요 업종 변경, 자산재평가 등 기획재정부령으로 정한 사유)으로 최근 3년 순손익액이 비정상적이면, 요건을 갖춘 경우 1주당 추정이익으로 가중평균 순손익액을 대신할 수 있습니다.',
      how: [
        '상속세·증여세 신고기한까지 신용평가전문기관·회계법인·세무법인 중 둘 이상이 산출한 1주당 추정이익의 평균',
        '평가기준일과 신고기한 사이 요건을 모두 갖춰야 하며, 갖추지 못하면 쓸 수 없습니다.',
        '체크하면 오른쪽 입력값이 "1주당 가중평균 순손익액"을 대신합니다.',
      ],
      src: [SRC.dec56, SRC.rule17_3],
    },
    bookAssets: {
      title: '재무상태표 자산총계',
      meaning: '평가기준일 현재 재무상태표의 자산총계(장부가액)입니다. 아래 조정액을 더해 상증법상 자산 평가액을 만듭니다.',
      how: [
        '평가기준일 현재 가결산 재무상태표 (평가기준일이 사업연도 중간이면 가결산이 필요합니다)',
        '평가기준일이 사업연도 말이면 법인세 신고 때 낸 표준재무상태표',
        '외부감사 대상 법인은 DART 감사보고서',
      ],
      src: [SRC.dec55, SRC.dart, SRC.hometax],
    },
    assetAdj: {
      title: '(±) 자산 평가 조정액',
      meaning: '장부가액을 상증법상 평가액으로 바꾸는 조정액의 합계입니다. 더하는 금액은 양수, 빼는 금액은 음수로 합산해 입력하세요.',
      how: [
        '(+) 토지·건물 등의 상증법 평가액(시가, 없으면 개별공시지가·기준시가 등)과 장부가액의 차액',
        '(+) 장부에 없지만 평가기준일 현재 받을 권리가 확정된 자산',
        '(−) 선급비용 중 평가기준일 현재 비용으로 확정된 금액',
        '(−) 이연법인세자산, 개발비 등 자산성이 없는 항목',
        '(−) 장부상 영업권 (아래 영업권 평가액과 중복되지 않게)',
      ],
      src: [SRC.dec55, SRC.rule17_2, SRC.act60, SRC.realty],
    },
    bookLiab: {
      title: '재무상태표 부채총계',
      meaning: '평가기준일 현재 재무상태표의 부채총계(장부가액)입니다.',
      how: ['평가기준일 현재 가결산 재무상태표 또는 표준재무상태표', '외부감사 대상 법인은 DART 감사보고서'],
      src: [SRC.dec55, SRC.dart],
    },
    liabAdj: {
      title: '(±) 부채 평가 조정액',
      meaning: '장부상 부채를 상증법상 부채로 바꾸는 조정액의 합계입니다. 더하는 금액은 양수, 빼는 금액은 음수로 합산해 입력하세요.',
      how: [
        '(+) 평가기준일까지 발생한 법인세·법인지방소득세·농어촌특별세 중 장부에 없는 금액',
        '(+) 평가기준일 전에 지급이 결정된 배당금·상여금 (이익잉여금처분계산서)',
        '(+) 평가기준일 현재 모든 임원·직원이 퇴직할 때 줄 퇴직금추계액 (퇴직급여충당금 조정명세서)',
        '(−) 퇴직급여충당금 등 각종 충당금, 이연법인세부채',
        '(−) 법인세법상 준비금 (다만, 법령상 의무 적립 책임준비금 등 일부는 부채로 인정)',
      ],
      src: [SRC.dec55, SRC.rule17_2],
    },
    includeGoodwill: {
      title: '영업권 평가액 가산',
      meaning: '순자산가액을 계산할 때 시행령 제59조 제2항에 따른 영업권 평가액을 자산에 더합니다. 영업권 = [최근 3년 순손익액 가중평균액 × 50% − 자기자본 × 10%] × 3.7908(5년, 10% 연금현가계수). 결과가 0 이하이면 0입니다.',
      how: [
        '순자산가치로만 평가하는 법인 중 일부(사업개시 후 3년 미만 법인, 부동산 등 비율 80% 이상 법인 등)와 일정한 계속 결손 법인은 영업권을 더하지 않습니다.',
        '순자산가치 단독평가 사유를 선택하면 자동으로 해제됩니다. 필요하면 다시 체크할 수 있습니다.',
        '정확한 제외 범위는 시행령 제55조 제3항 원문으로 확인하세요.',
      ],
      src: [SRC.dec55, SRC.dec59],
    },
    equity: {
      title: '자기자본 (영업권 계산용)',
      meaning: '영업권 공식에서 "평가기준일 현재 자기자본 × 10%"를 계산할 때 쓰는 금액입니다. 비워 두면 위에서 계산한 순자산가액(영업권 가산 전)을 씁니다.',
      how: [
        '실무에서는 상증법 평가액 기준 자산에서 부채를 뺀 금액을 주로 씁니다.',
        '장부가액 기준 자기자본과 다를 수 있으므로, 어느 기준을 쓸지 국세청 예규를 확인하세요.',
      ],
      src: [SRC.dec59, SRC.taxlaw],
    },
    isMajor: {
      title: '최대주주등 보유 주식',
      meaning: '최대주주 또는 최대출자자와 그 특수관계인(최대주주등)이 보유한 주식은 경영권 프리미엄을 반영해 평가액에 20%를 더합니다. 최대주주등은 주주 1명과 그 특수관계인의 보유 주식 합계가 가장 많은 경우의 그 주주와 특수관계인 모두를 말합니다.',
      how: [
        '주식등변동상황명세서·주주명부로 주주별 지분율 확인',
        '친족, 사용인, 지배 법인 등 특수관계인 범위는 시행령 제2조의2로 확인',
      ],
      src: [SRC.act63, SRC.dec19, SRC.dec2_2],
    },
    companySize: {
      title: '기업 규모 (할증 제외 판정)',
      meaning: '중소기업, 그리고 직전 3개 사업연도 평균 매출액이 5천억 원 미만인 중견기업의 주식은 최대주주 할증을 하지 않습니다. 그 밖의 기업은 20%를 할증합니다.',
      how: [
        '중소기업: 중소기업현황정보시스템의 중소기업 확인서, 법인세 신고서의 "중소기업 등 기준검토표"',
        '중견기업: 중견기업정보마루의 중견기업 확인서, 최근 3년 손익계산서 매출액',
      ],
      src: [SRC.act63, SRC.dec53, SRC.sminfo, SRC.mme],
    },
    premiumExempt: {
      title: '그 밖의 할증 제외 사유',
      meaning: '규모와 관계없이 할증을 하지 않는 사유가 있습니다. 해당하면 체크하세요.',
      how: [
        '평가기준일이 속하는 사업연도 전 3년 안의 사업연도부터 계속해서 법인세법상 결손금이 있는 법인',
        '평가기준일 전후 6개월 안에 최대주주등이 보유 주식 전부를 최대주주등이 아닌 사람에게 양도한 경우 등',
        '그 밖에 시행령 제53조에 정한 사유',
      ],
      src: [SRC.act63, SRC.dec53],
    },
  };

  // ---------------------------------------------------------------------------
  // DOM helpers
  // ---------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  const form = $('form');

  const NUM_IDS = [
    'sharesOutstanding', 'sharesHeld', 'marketPrice',
    'totalAssets', 'realEstateAssets', 'stockAssets',
    'income1', 'income2', 'income3', 'add1', 'add2', 'add3', 'sub1', 'sub2', 'sub3',
    'shares1', 'shares2', 'shares3', 'capRate', 'estimatedEps',
    'bookAssets', 'assetAdj', 'bookLiab', 'liabAdj', 'equity',
  ];
  const TEXT_IDS = ['companyName', 'valuationDate', 'typeOverride', 'companySize'];
  const CHECK_IDS = ['flagLiquidation', 'flagStartup', 'flagSuspended', 'flagLifespan', 'useEstimated', 'includeGoodwill', 'isMajor', 'premiumExempt'];

  /** Parse a formatted number. Return null for an empty or bad value. */
  function parseNum(str) {
    if (str == null) return null;
    const s = String(str).replace(/[,\s원주%]/g, '').replace(/[−–]/g, '-');
    if (s === '' || s === '-') return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  const nf0 = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
  const nf4 = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 });
  const won = (n) => (n == null || !Number.isFinite(n) ? '—' : nf0.format(n) + '원');
  const num = (n) => (n == null || !Number.isFinite(n) ? '—' : nf0.format(n));
  const pct = (r) => (r == null || !Number.isFinite(r) ? '—' : nf2.format(r * 100) + '%');

  /** Write a Korean amount in words, for example "12억 3,456만 원". */
  function koreanAmount(n) {
    if (!Number.isFinite(n) || n === 0) return '';
    const sign = n < 0 ? '-' : '';
    let v = Math.floor(Math.abs(n));
    const units = [['조', 1e12], ['억', 1e8], ['만', 1e4]];
    const parts = [];
    for (const [u, base] of units) {
      const q = Math.floor(v / base);
      if (q > 0) { parts.push(nf0.format(q) + u); v -= q * base; }
    }
    if (v > 0) parts.push(nf0.format(v));
    return sign + parts.join(' ') + ' 원';
  }

  function readInputs() {
    const v = {};
    let bad = false;
    NUM_IDS.forEach((id) => {
      const el = $(id);
      const n = parseNum(el.value);
      el.classList.toggle('invalid', Number.isNaN(n));
      if (Number.isNaN(n)) bad = true;
      v[id] = Number.isNaN(n) ? null : n;
    });
    TEXT_IDS.forEach((id) => { v[id] = $(id).value; });
    CHECK_IDS.forEach((id) => { v[id] = $(id).checked; });
    v._bad = bad;
    return v;
  }

  // ---------------------------------------------------------------------------
  // Calculation
  // ---------------------------------------------------------------------------
  const z = (x) => (x == null ? 0 : x);
  const trunc = (x) => (Number.isFinite(x) ? Math.trunc(x) : x);

  function compute(v) {
    const r = { warnings: [], steps: [] };
    const shares = v.sharesOutstanding;
    r.sharesOk = shares != null && shares > 0;
    if (!r.sharesOk) r.warnings.push({ cls: 'err', text: '발행주식총수(평가기준일 현재)를 입력하세요.' });
    if (v._bad) r.warnings.push({ cls: 'err', text: '숫자로 읽을 수 없는 입력값이 있습니다(빨간 칸).' });

    // 1. Company type.
    r.reRatio = v.totalAssets > 0 && v.realEstateAssets != null ? v.realEstateAssets / v.totalAssets : null;
    r.stRatio = v.totalAssets > 0 && v.stockAssets != null ? v.stockAssets / v.totalAssets : null;
    const reasons = [];
    if (v.flagLiquidation) reasons.push('청산절차 진행 중 등');
    if (v.flagStartup) reasons.push('사업개시 전 또는 3년 미만');
    if (v.flagSuspended) reasons.push('휴업·폐업 중');
    if (v.flagLifespan) reasons.push('잔여 존속기한 3년 이내');
    if (r.reRatio != null && r.reRatio >= 0.8) reasons.push('부동산 등 비율 80% 이상');
    if (r.stRatio != null && r.stRatio >= 0.8) reasons.push('주식등 비율 80% 이상');
    let autoType = 'general';
    if (reasons.length) autoType = 'navonly';
    else if (r.reRatio != null && r.reRatio >= 0.5) autoType = 'realestate';
    r.autoType = autoType;
    r.type = v.typeOverride && v.typeOverride !== 'auto' ? v.typeOverride : autoType;
    r.reasons = reasons;
    if (v.typeOverride !== 'auto' && v.typeOverride !== autoType) {
      r.warnings.push({ cls: '', text: '법인 유형을 직접 지정했습니다. 자동 판정 결과(' + TYPE_LABEL[autoType] + ')와 다릅니다.' });
    }
    if (v.totalAssets == null && v.typeOverride === 'auto') {
      r.warnings.push({ cls: '', text: '판정용 자산총액이 없어 부동산·주식 비율을 판정하지 않았습니다. 일반법인으로 가정합니다.' });
    }

    // 2. Net profit per year.
    r.years = [1, 2, 3].map((i) => {
      const inc = v['income' + i], add = v['add' + i], sub = v['sub' + i];
      const provided = inc != null || add != null || sub != null;
      const net = provided ? z(inc) + z(add) - z(sub) : null;
      const sh = v['shares' + i] != null && v['shares' + i] > 0 ? v['shares' + i] : shares;
      const eps = net != null && sh > 0 ? trunc(net / sh) : null;
      return { i, provided, net, sh, eps };
    });
    const allYears = r.years.every((y) => y.provided);
    const anyYear = r.years.some((y) => y.provided);
    r.allYears = allYears;

    // Weighted average EPS (3:2:1).
    const epsVals = r.years.map((y) => z(y.eps));
    r.weightedEps = trunc((epsVals[0] * 3 + epsVals[1] * 2 + epsVals[2]) / 6);
    // Weighted average total net profit (3:2:1), for goodwill.
    const netVals = r.years.map((y) => z(y.net));
    r.weightedNet = trunc((netVals[0] * 3 + netVals[1] * 2 + netVals[2]) / 6);

    r.usedEstimated = v.useEstimated && v.estimatedEps != null;
    if (v.useEstimated && v.estimatedEps == null) r.warnings.push({ cls: '', text: '추정이익 사용을 선택했지만 1주당 추정이익이 비어 있습니다. 실적 기준으로 계산합니다.' });
    r.epsBase = r.usedEstimated ? trunc(v.estimatedEps) : r.weightedEps;

    r.capRate = v.capRate != null && v.capRate > 0 ? v.capRate / 100 : 0.10;
    if (v.capRate != null && v.capRate !== 10) r.warnings.push({ cls: '', text: '순손익가치환원율을 ' + nf4.format(v.capRate) + '%로 바꿨습니다. 현행 기준은 10%입니다.' });
    r.plvRaw = trunc(r.epsBase / r.capRate);
    r.plv = Math.max(0, r.plvRaw);

    if (r.type !== 'navonly' && !allYears && !r.usedEstimated) {
      r.warnings.push({ cls: anyYear ? '' : 'err', text: anyYear
        ? '3개 사업연도 중 비어 있는 연도는 순손익액 0으로 계산했습니다.'
        : '순손익가치 계산에 필요한 최근 3개 사업연도 금액을 입력하세요.' });
    }

    // 3. Net asset value.
    r.assetsEval = z(v.bookAssets) + z(v.assetAdj);
    r.liabEval = z(v.bookLiab) + z(v.liabAdj);
    r.navPre = r.assetsEval - r.liabEval;
    r.equity = v.equity != null ? v.equity : r.navPre;
    r.goodwillRaw = trunc((r.weightedNet * 0.5 - r.equity * GOODWILL_RATE) * ANNUITY);
    r.goodwill = v.includeGoodwill ? Math.max(0, r.goodwillRaw) : 0;
    r.navTotalRaw = r.navPre + r.goodwill;
    r.navTotal = Math.max(0, r.navTotalRaw);
    r.navps = r.sharesOk ? trunc(r.navTotal / shares) : null;
    if (v.bookAssets == null) r.warnings.push({ cls: 'err', text: '순자산가치 계산에 필요한 재무상태표 자산총계를 입력하세요.' });
    if (r.navTotalRaw < 0) r.warnings.push({ cls: '', text: '순자산가액이 0 이하라서 0원으로 봅니다.' });
    if (r.plvRaw < 0 && r.type !== 'navonly') r.warnings.push({ cls: '', text: '1주당 가중평균 순손익액이 음수라서 순손익가치를 0원으로 봅니다.' });

    // 4. Combine.
    if (r.navps == null) {
      r.supp = null;
    } else if (r.type === 'navonly') {
      r.wP = 0; r.wN = 1;
      r.weighted = r.navps; r.floor = null; r.supp = r.navps; r.floorApplied = false;
    } else {
      const wP = r.type === 'realestate' ? 2 : 3;
      const wN = 5 - wP;
      r.wP = wP; r.wN = wN;
      r.weighted = trunc((r.plv * wP + r.navps * wN) / 5);
      r.floor = trunc(r.navps * NAV_FLOOR);
      r.floorApplied = r.floor > r.weighted;
      r.supp = Math.max(r.weighted, r.floor);
    }

    r.usedMarket = v.marketPrice != null && v.marketPrice > 0;
    r.base = r.usedMarket ? trunc(v.marketPrice) : r.supp;

    // 5. Premium.
    r.premiumApplies = !!v.isMajor && v.companySize === 'large' && !v.premiumExempt;
    r.premiumReason = !v.isMajor ? '최대주주등 보유 주식 아님'
      : v.companySize === 'sme' ? '중소기업이라 할증 제외'
      : v.companySize === 'mid' ? '매출 5천억 원 미만 중견기업이라 할증 제외'
      : v.premiumExempt ? '할증 제외 사유 해당'
      : '20% 할증 적용';
    r.final = r.base == null ? null : trunc(r.base * (r.premiumApplies ? 1 + PREMIUM : 1));
    r.total = r.final != null && v.sharesHeld != null ? r.final * v.sharesHeld : null;

    if (r.usedMarket) r.warnings.push({ cls: 'ok', text: '시가를 입력해 보충적 평가액 대신 시가를 기준으로 계산했습니다.' });
    if (r.usedEstimated) r.warnings.push({ cls: '', text: '1주당 추정이익을 사용했습니다. 시행령 제56조 제2항의 요건을 갖췄는지 확인하세요.' });
    if (v.sharesHeld == null && r.final != null) r.warnings.push({ cls: '', text: '평가대상 주식수를 입력하면 총 평가액을 계산합니다.' });
    return r;
  }

  const TYPE_LABEL = {
    general: '일반법인 (3:2)',
    realestate: '부동산과다보유법인 (2:3)',
    navonly: '순자산가치 단독평가',
  };

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function setCell(id, value) {
    const el = $(id);
    el.textContent = value == null ? '—' : num(value);
    el.classList.toggle('neg', value != null && value < 0);
  }

  function render(v, r) {
    // Year labels.
    const d = v.valuationDate ? new Date(v.valuationDate) : null;
    document.querySelectorAll('.yr-label').forEach((el) => {
      const off = Number(el.dataset.offset);
      el.textContent = d && !isNaN(d) ? '직전 ' + off + '년 (' + (d.getFullYear() - off) + ')' : '직전 ' + off + '년';
    });

    // Ratios.
    const rb = $('ratioBox');
    if (r.reRatio == null && r.stRatio == null) rb.textContent = '자산총액을 입력하면 비율을 계산합니다.';
    else rb.innerHTML = '<span>부동산 등 <b>' + pct(r.reRatio) + '</b></span><span>주식등 <b>' + pct(r.stRatio) + '</b></span><span>→ <b>' + TYPE_LABEL[r.autoType] + '</b></span>';

    // Per-year cells.
    r.years.forEach((y) => { setCell('net' + y.i, y.net); setCell('eps' + y.i, y.eps); });

    // Header.
    $('resCompany').textContent = v.companyName ? v.companyName : '평가 결과';
    const badge = $('resType');
    badge.textContent = TYPE_LABEL[r.type];
    badge.className = 'badge ' + r.type;

    $('resFinal').textContent = won(r.final);
    $('resTotal').textContent = won(r.total);
    $('resTotalWords').textContent = r.total != null ? koreanAmount(r.total) : '';

    // Key-value rows.
    const rows = [];
    const row = (k, val, cls) => rows.push('<dt>' + k + '</dt><dd' + (cls ? ' class="' + cls + '"' : '') + '>' + val + '</dd>');
    const sep = () => rows.push('<div class="sep"></div>');
    if (r.type !== 'navonly') row('1주당 순손익가치', won(r.plv));
    row('1주당 순자산가치', won(r.navps));
    if (v.includeGoodwill) row('· 영업권 평가액 (전체)', won(r.goodwill));
    sep();
    if (r.type !== 'navonly') {
      row('가중평균액 (' + r.wP + ':' + r.wN + ')', won(r.weighted));
      row('하한 (순자산가치 × 80%)', won(r.floor));
    }
    row('보충적 평가액', won(r.supp), r.usedMarket ? '' : 'hl');
    if (r.usedMarket) row('시가 (우선 적용)', won(r.base), 'hl');
    row('최대주주 할증', r.premiumApplies ? '+20%' : '없음');
    $('resRows').innerHTML = rows.join('');

    $('resWarnings').innerHTML = r.warnings.map((w) => '<li class="' + w.cls + '">' + escapeHtml(w.text) + '</li>').join('');

    // Goodwill note.
    $('goodwillNote').textContent = v.includeGoodwill
      ? '계산된 영업권: ' + won(Math.max(0, r.goodwillRaw)) + (r.goodwillRaw <= 0 ? ' (초과이익이 없어 0원)' : '')
      : '영업권을 더하지 않습니다.';

    renderSteps(v, r);
  }

  function renderSteps(v, r) {
    const S = [];
    const add = (title, body) => S.push('<li><div class="s-title">' + title + '</div><div class="s-body">' + body + '</div></li>');

    add('법인 유형 판정',
      '부동산 등 비율 ' + pct(r.reRatio) + ', 주식등 비율 ' + pct(r.stRatio) +
      (r.reasons.length ? ' · 순자산가치 단독평가 사유: ' + r.reasons.join(', ') : '') +
      ' → <b>' + TYPE_LABEL[r.type] + '</b>' + (v.typeOverride !== 'auto' ? ' (직접 지정)' : ''));

    const yrRows = r.years.map((y) => '<tr><th>직전 ' + y.i + '년</th><td>' + num(y.net) + '</td><td>' + num(y.sh) + '</td><td>' + num(y.eps) + '</td><td>' + (4 - y.i) + '</td></tr>').join('');
    add('사업연도별 순손익액 (소득금액 + 가산 − 차감)',
      '<table><thead><tr><th>연도</th><th>순손익액</th><th>주식수</th><th>1주당</th><th>가중치</th></tr></thead><tbody>' + yrRows + '</tbody></table>');

    const e = r.years.map((y) => num(z(y.eps)));
    add('1주당 가중평균 순손익액',
      '<code>(' + e[0] + ' × 3 + ' + e[1] + ' × 2 + ' + e[2] + ' × 1) ÷ 6</code> = <b>' + won(r.weightedEps) + '</b>' +
      (r.usedEstimated ? ' → 1주당 추정이익 <b>' + won(r.epsBase) + '</b>으로 대체' : ''));

    add('1주당 순손익가치',
      '<code>' + num(r.epsBase) + ' ÷ ' + nf4.format(r.capRate * 100) + '%</code> = ' + won(r.plvRaw) +
      (r.plvRaw < 0 ? ' → 음수이므로 <b>0원</b>' : ' → <b>' + won(r.plv) + '</b>') +
      (r.type === 'navonly' ? ' (순자산가치 단독평가라 최종 계산에는 쓰지 않음)' : ''));

    add('순자산가액 (영업권 가산 전)',
      '자산 <code>' + num(z(v.bookAssets)) + ' + (' + num(z(v.assetAdj)) + ')</code> − 부채 <code>' + num(z(v.bookLiab)) + ' + (' + num(z(v.liabAdj)) + ')</code> = <b>' + won(r.navPre) + '</b>');

    const n = r.years.map((y) => num(z(y.net)));
    add('영업권 평가액',
      v.includeGoodwill
        ? '<code>(' + num(r.weightedNet) + ' × 50% − ' + num(r.equity) + ' × 10%) × ' + ANNUITY.toFixed(4) + '</code> = ' + won(r.goodwillRaw) +
          ' → <b>' + won(r.goodwill) + '</b>' +
          '<br><small>최근 3년 순손익액 가중평균액(전체) = (' + n[0] + ' × 3 + ' + n[1] + ' × 2 + ' + n[2] + ' × 1) ÷ 6 = ' + won(r.weightedNet) + '</small>'
        : '가산하지 않음');

    add('1주당 순자산가치',
      '<code>max(0, ' + num(r.navPre) + ' + ' + num(r.goodwill) + ') ÷ ' + num(v.sharesOutstanding) + '</code> = <b>' + won(r.navps) + '</b>');

    if (r.type === 'navonly') {
      add('보충적 평가액', '순자산가치 단독평가 → <b>' + won(r.supp) + '</b>');
    } else {
      add('가중평균 및 하한 비교',
        '<code>(' + num(r.plv) + ' × ' + r.wP + ' + ' + num(r.navps) + ' × ' + r.wN + ') ÷ 5</code> = ' + won(r.weighted) +
        ' · 하한 <code>' + num(r.navps) + ' × 80%</code> = ' + won(r.floor) +
        ' → <b>' + won(r.supp) + '</b>' + (r.floorApplied ? ' (하한 적용)' : ''));
    }

    if (r.usedMarket) add('시가 적용', '시가가 있으므로 <b>' + won(r.base) + '</b>을 기준으로 합니다.');

    add('최대주주 할증',
      r.premiumReason + ' → <code>' + num(r.base) + (r.premiumApplies ? ' × 1.2' : '') + '</code> = <b>' + won(r.final) + '</b>');

    add('총 평가액',
      '<code>' + num(r.final) + ' × ' + num(v.sharesHeld) + '주</code> = <b>' + won(r.total) + '</b>' + (r.total ? ' (' + koreanAmount(r.total) + ')' : ''));

    $('steps').innerHTML = S.join('');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---------------------------------------------------------------------------
  // State: save, load, update
  // ---------------------------------------------------------------------------
  function snapshot() {
    const s = {};
    NUM_IDS.concat(TEXT_IDS).forEach((id) => { s[id] = $(id).value; });
    CHECK_IDS.forEach((id) => { s[id] = $(id).checked; });
    return s;
  }

  function restore(s) {
    NUM_IDS.concat(TEXT_IDS).forEach((id) => { if (s[id] != null) $(id).value = s[id]; });
    CHECK_IDS.forEach((id) => { if (typeof s[id] === 'boolean') $(id).checked = s[id]; });
    NUM_IDS.forEach((id) => formatField($(id)));
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot())); } catch (_) { /* Storage can be blocked. Ignore. */ }
  }

  function update() {
    $('estimatedEps').disabled = !$('useEstimated').checked;
    const v = readInputs();
    const r = compute(v);
    render(v, r);
    save();
  }

  function formatField(el) {
    const n = parseNum(el.value);
    if (n == null || Number.isNaN(n)) return;
    el.value = nf4.format(n);
  }

  // When the user selects a NAV-only reason, clear the goodwill box once.
  const NAV_FLAGS = ['flagLiquidation', 'flagStartup', 'flagSuspended', 'flagLifespan'];
  NAV_FLAGS.forEach((id) => {
    $(id).addEventListener('change', (e) => { if (e.target.checked) $('includeGoodwill').checked = false; });
  });

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  NUM_IDS.forEach((id) => {
    const el = $(id);
    // Add thousands separators when the field loses focus.
    el.addEventListener('blur', () => { formatField(el); save(); });
  });

  // ---------------------------------------------------------------------------
  // Toolbar
  // ---------------------------------------------------------------------------
  const EXAMPLE = {
    companyName: '(주)예시테크', valuationDate: '2026-06-30',
    sharesOutstanding: 100000, sharesHeld: 30000, marketPrice: '',
    totalAssets: 9000000000, realEstateAssets: 3500000000, stockAssets: 300000000,
    income1: 2000000000, income2: 1700000000, income3: 1400000000,
    add1: 50000000, add2: 40000000, add3: 30000000,
    sub1: 400000000, sub2: 340000000, sub3: 280000000,
    shares1: '', shares2: '', shares3: '', capRate: 10, estimatedEps: '',
    bookAssets: 8000000000, assetAdj: 1200000000, bookLiab: 4500000000, liabAdj: 200000000, equity: '',
    typeOverride: 'auto', companySize: 'sme',
    flagLiquidation: false, flagStartup: false, flagSuspended: false, flagLifespan: false,
    useEstimated: false, includeGoodwill: true, isMajor: true, premiumExempt: false,
  };

  $('btnExample').addEventListener('click', () => {
    const s = {};
    Object.keys(EXAMPLE).forEach((k) => { s[k] = typeof EXAMPLE[k] === 'boolean' ? EXAMPLE[k] : String(EXAMPLE[k]); });
    restore(s);
    update();
  });

  $('btnReset').addEventListener('click', () => {
    if (!confirm('입력값을 모두 지울까요?')) return;
    NUM_IDS.forEach((id) => { $(id).value = ''; });
    $('companyName').value = '';
    $('valuationDate').value = '';
    $('typeOverride').value = 'auto';
    $('companySize').value = 'sme';
    CHECK_IDS.forEach((id) => { $(id).checked = id === 'includeGoodwill'; });
    $('capRate').value = '10';
    update();
  });

  $('btnPrint').addEventListener('click', () => window.print());

  // ---------------------------------------------------------------------------
  // Tooltip
  // ---------------------------------------------------------------------------
  const tip = $('tooltip');
  let tipOwner = null;
  let pinned = false;
  let hideTimer = null;
  const canHover = window.matchMedia('(hover: hover)').matches;

  function tipHtml(key) {
    const t = TIPS[key];
    if (!t) return '<p>도움말이 없습니다.</p>';
    const how = Array.isArray(t.how) ? '<ul>' + t.how.map((h) => '<li>' + escapeHtml(h) + '</li>').join('') + '</ul>' : escapeHtml(t.how);
    const src = '<ul>' + t.src.map((s) => '<li><a href="' + encodeURI(s.url) + '" target="_blank" rel="noopener">' + escapeHtml(s.label) + '</a></li>').join('') + '</ul>';
    return '<button type="button" class="tip-close" aria-label="닫기">×</button>' +
      '<h4>' + escapeHtml(t.title) + '</h4><dl>' +
      '<dt>의미</dt><dd>' + escapeHtml(t.meaning) + '</dd>' +
      '<dt>찾는 방법</dt><dd>' + how + '</dd>' +
      '<dt>출처 · 근거</dt><dd>' + src + '</dd></dl>';
  }

  function positionTip(btn) {
    const b = btn.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    tip.style.left = '0px'; tip.style.top = '0px';
    const t = tip.getBoundingClientRect();
    let left = b.left + b.width / 2 - t.width / 2;
    left = Math.max(12, Math.min(left, vw - t.width - 12));
    let top = b.bottom + 8;
    if (top + t.height > vh - 12 && b.top - t.height - 8 > 12) top = b.top - t.height - 8;
    top = Math.max(12, Math.min(top, vh - t.height - 12));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function showTip(btn, pin) {
    clearTimeout(hideTimer);
    if (tipOwner && tipOwner !== btn) tipOwner.setAttribute('aria-expanded', 'false');
    if (tipOwner !== btn) {
      tip.innerHTML = tipHtml(btn.dataset.tip);
      tip.querySelector('.tip-close').addEventListener('click', () => hideTip(true));
    }
    tipOwner = btn;
    pinned = !!pin;
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-describedby', 'tooltip');
    tip.hidden = false;
    positionTip(btn);
  }

  function hideTip(force) {
    if (pinned && !force) return;
    tip.hidden = true;
    pinned = false;
    if (tipOwner) { tipOwner.setAttribute('aria-expanded', 'false'); tipOwner.removeAttribute('aria-describedby'); }
    tipOwner = null;
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => hideTip(false), 180);
  }

  document.querySelectorAll('.info').forEach((btn) => {
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (tipOwner === btn && pinned) hideTip(true);
      else showTip(btn, true);
    });
    if (canHover) {
      btn.addEventListener('mouseenter', () => { if (!pinned) showTip(btn, false); });
      btn.addEventListener('mouseleave', scheduleHide);
    }
    btn.addEventListener('focus', () => { if (!pinned) showTip(btn, false); });
    btn.addEventListener('blur', () => { if (!pinned) scheduleHide(); });
  });

  tip.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  tip.addEventListener('mouseleave', scheduleHide);
  document.addEventListener('click', (e) => { if (!tip.hidden && !tip.contains(e.target)) hideTip(true); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !tip.hidden) { const o = tipOwner; hideTip(true); if (o) o.focus(); }
  });
  window.addEventListener('resize', () => { if (tipOwner && !tip.hidden) positionTip(tipOwner); });
  window.addEventListener('scroll', () => { if (tipOwner && !tip.hidden) positionTip(tipOwner); }, { passive: true });

  // Stop clicks on an info button inside a <label> from toggling the checkbox.
  document.querySelectorAll('label .info').forEach((btn) => {
    btn.addEventListener('mousedown', (e) => e.preventDefault());
  });

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) restore(saved);
  } catch (_) { /* Bad saved data. Ignore it. */ }
  if (!$('capRate').value) $('capRate').value = '10';
  update();

  // Expose the pure function for tests.
  window.__valuation = { compute, parseNum, ANNUITY };
})();
