---
artifact: opportunity-tree
version: "1.0"
created: 2026-11-30
status: draft
---

# Opportunity Solution Tree: 합작 완주율과 작은 방송인의 PV 획득

## Desired Outcome

**Outcome Statement:** 오버추어에서 시작된 PV 합작이 **기한 내 공개까지 완주하는 비율**을 높이고, 그 결과물이 **작은 방송인**에게 돌아가게 한다.
**Current State:** 측정값 없음. 커뮤니티 관찰 기반 가설 baseline = 공개 지연·무산 포함 완주율 약 50% (Step 1 Rec. 4의 크레딧/무산 공지 분석으로 확정 예정)
**Target State:** ① 기한 내 공개 완주율 **70% 이상** ② 월 공개 PV **30편** ③ 그중 구독자 1만 이하 방송인 대상 비율 **50% 이상**
**Timeframe:** 정식 출시 후 6개월 (2027-03 출시 가정 → 2027-09)
**Owner:** PM (오버추어 코어팀)

### Why This Outcome Matters

- 완주된 합작만이 참가자에게 크레딧·포트폴리오, 방송인에게 PV, 플랫폼에 입소문을 남긴다. 무산된 합작은 모든 참여자에게 부정적 기억만 남기고 재참여 의향을 떨어뜨린다.
- "작은 방송인 대상 비율"은 오버추어의 차별적 미션(큰 팬덤이 없어도 PV를 받을 수 있다)을 지키는 가드레일이다.

---

## Visual Tree

```mermaid
graph TD
    OUT["🎯 OUTCOME<br/>기한 내 공개 완주율 70%+<br/>월 공개 PV 30편 · 작은 방송인 대상 50%+"]

    OUT --> O1["O1. 주최자가 진행 상황을<br/>한눈에 보고 관리하기 어렵다"]
    OUT --> O2["O2. 이탈(잠수)이 늦게 드러나고<br/>대타를 빨리 못 구한다"]
    OUT --> O3["O3. 작은 방송인은 PV를<br/>요청할 통로·명분이 없다"]
    OUT --> O4["O4. 참가 기록·크레딧이 남지 않아<br/>다음 참여 동기가 약하다"]
    OUT --> O5["O5. 권리·규칙이 불명확해<br/>시작부터 불안하다"]

    O1 --> S1A["1A 곡 타임라인 구간 배정 보드"]
    O1 --> S1B["1B 단계 체크인 + 자동 리마인드 봇"]
    O1 --> S1C["1C 규격 자동 검사 업로드함"]
    O2 --> S2A["2A 익명 조기 반납 버튼"]
    O2 --> S2B["2B 대타 대기열(서포터 풀)"]
    O3 --> S3A["3A 방송인 'PV 받을 준비' 요청 카드"]
    O3 --> S3B["3B 시즌 합작 이벤트(플랫폼 주최)"]
    O3 --> S3C["3C 소액 후원형/유상 의뢰 + 에스크로"]
    O4 --> S4A["4A 자동 크레딧 생성기"]
    O4 --> S4B["4B 크레딧 포트폴리오 프로필 + 배지"]
    O4 --> S4C["4C 공개일 워치파티"]
    O5 --> S5A["5A 합작 규칙 카드(음원·2차창작·AI·수익화)"]
    O5 --> S5B["5B 연령별 보호 정책"]

    S1A --> T1A["Test: 주최자 5명 Figma 프로토 배정 시연"]
    S2A --> T2A["Test: 진행 중 합작 2건에 반납 폼 시범 적용"]
    S3A --> T3A["Test: 작은 방송인 10명에 요청 카드 랜딩 노출"]
    S4A --> T4A["Test: 과거 합작 크레딧 재생성 정확도"]
    S3B --> T3B["Test: 컨시어지 시즌 합작 1회 수동 운영"]
```

---

## Opportunity Branches

### Opportunity 1: 주최자가 진행 상황을 한눈에 보고 관리하기 어렵다

**Description:** "누가 어떤 구간을 맡았고 어디까지 했는지"를 알기 위해 시트·디코·드라이브를 오가야 한다.
**Impact Potential:** High
**Confidence:** Medium (가설 페르소나 4/8, 실인터뷰 필요)

**Evidence:**
- Step 1 Theme 1: "그림은 하나도 못 그렸는데 2주가 갔어요." (P1, 가설 발화)
- Step 1 Theme 1: 편집자에게 지연이 누적됨 (P3)
- JTBD Functional Pains: 5개 도구 수동 동기화

#### Solutions

**Solution 1A: 곡 타임라인 구간 배정 보드**
- Description: 음원 파형 위에 구간(컷)을 나누고 참가자를 드래그로 배정. 선착순/지정/추첨 방식 선택. 구간별 상태(미배정·러프·완성·검수완료)를 색으로 표시.
- Effort: L
- Riskiest Assumption: 주최자가 시트 대신 이 보드를 쓸 만큼 배정 작업이 고통스럽다.
- Assumption Test: Figma 프로토로 주최자 5명에게 지난 합작을 재배정하게 하고 소요 시간·선호 비교.

**Solution 1B: 단계 체크인 + 자동 리마인드 봇**
- Description: 러프·완성 등 중간 마감을 설정하면 디스코드 봇/이메일이 D-7, D-3, D-1 자동 리마인드. 주최자 이름이 아닌 "오버추어 봇" 명의.
- Effort: M
- Riskiest Assumption: 봇 리마인드가 주최자 개인 독촉보다 참가자 반응률이 같거나 높다.
- Assumption Test: 진행 중 합작 1건에서 디스코드 웹훅으로 수동 리마인드 A/B.

**Solution 1C: 규격 자동 검사 업로드함**
- Description: 업로드 시 해상도·비율·포맷·fps·투명 배경 여부를 즉시 검사하고 불일치 시 업로더에게 바로 알림.
- Effort: M
- Riskiest Assumption: 규격 불일치가 편집 지연의 주요 원인이다.
- Assumption Test: 편집자 5명 인터뷰 + 과거 수합 파일 샘플 검사.

---

### Opportunity 2: 이탈(잠수)이 늦게 드러나고 대타를 빨리 못 구한다

**Description:** 이탈 예정자는 말하기 어려워 침묵하고, 주최자는 마감 직후에야 빈 컷을 발견한다.
**Impact Potential:** High
**Confidence:** Medium

**Evidence:**
- Theme 2: "40명 중에 6명이 잠수였어요." (P1)
- Theme 2: "못 낼 것 같으면 어떻게 말해야 할지 몰라서…" (P2)
- Insight 2: 잠수는 '말하기 어려운 구조' 문제

#### Solutions

**Solution 2A: 익명 조기 반납 버튼**
- Description: 참가자가 사유 입력 없이 "이 구간 반납하기"를 누르면 주최자에게는 "구간 n이 비었습니다"만 알림. 마감 7일 전까지 반납 시 이력에 패널티 없음.
- Effort: S
- Riskiest Assumption: 낮은 마찰이 주어지면 이탈자가 침묵 대신 반납을 선택한다.
- Assumption Test: 진행 중 합작 2건에 구글폼 기반 "조용한 반납 폼"을 시범 제공, 반납 건수 vs 잠수 건수 측정.

**Solution 2B: 대타 대기열(서포터 풀)**
- Description: 신청 시 "대타 가능" 체크한 참가자·외부 서포터를 대기열로 관리, 빈 구간 발생 시 순서대로 제안 알림(24시간 수락 제한).
- Effort: M
- Riskiest Assumption: 대타 의향자가 합작당 최소 2–3명 존재한다.
- Assumption Test: 신청서에 "대타 가능" 문항 추가 후 응답률 측정.

---

### Opportunity 3: 작은 방송인은 PV를 요청할 통로·명분이 없다

**Description:** 작은 방송인은 PV가 필요하지만 스스로 요청하면 민망하고, 팬덤이 작아 자연발생 합작도 어렵다.
**Impact Potential:** High (플랫폼 미션의 핵심)
**Confidence:** Low–Medium (방송인 측 가설 근거가 가장 약함)

**Evidence:**
- Theme 4: "PV 만들어주세요 하면 너무 관종 같잖아요." (P4)
- Theme 4: 데뷔 PV 견적 보고 데뷔를 미룰 뻔 (P6)
- Theme 7: 팬 합작 리액션 클립이 채널 최고 조회수 (P5)

#### Solutions

**Solution 3A: 방송인 'PV 받을 준비' 요청 카드**
- Description: 방송인이 기념일·원하는 분위기·2차 창작 가이드·리액션 방송 약속을 담은 카드를 등록. 창작자/팬이 카드를 보고 합작을 개설. 비공개 모드(링크 공유만) 지원으로 무반응 시 체면 보호.
- Effort: M
- Riskiest Assumption: 방송인이 "요청"이 아닌 "참여 신청" 형식이면 거부감 없이 등록한다.
- Assumption Test: 작은 방송인 10명에게 랜딩 페이지 노출, 등록 의향(대기 신청) 전환율 측정.

**Solution 3B: 시즌 합작 이벤트 (플랫폼 주최)**
- Description: 분기별 "작은 방송인 n주년 시즌", "연말 결산 PV 시즌" 등 플랫폼이 판을 깔고 여러 합작을 동시에 개설. 방송인은 참여 신청만 하면 됨 — 요청의 명분을 플랫폼이 제공.
- Effort: M (운영 비중 높음)
- Riskiest Assumption: 시즌이라는 명분이 창작자 참여를 끌어낼 만큼 매력적이다.
- Assumption Test: 컨시어지 방식으로 시즌 합작 1회 수동 운영(방송인 5명, 합작 5개).

**Solution 3C: 소액 후원형/유상 의뢰 + 에스크로**
- Description: 방송인이 예산을 걸고 합작 또는 소규모 팀을 의뢰. 에스크로 결제 후 마일스톤별 정산.
- Effort: XL (결제·정산·세무·분쟁 처리)
- Riskiest Assumption: 작은 방송인에게 "소액이라도 지불할 의향"이 있다.
- Assumption Test: 랜딩에서 가격 티어(무상/3만/10만/30만 원)별 대기 신청 비교.

---

### Opportunity 4: 참가 기록·크레딧이 남지 않아 다음 참여 동기가 약하다

**Description:** 크레딧은 마지막에 수작업으로 만들어지고 오기·누락이 생기며, 참가 이력은 흩어진다.
**Impact Potential:** Medium–High (재참여·네트워크 효과)
**Confidence:** Medium

**Evidence:**
- Theme 3: "합작 참여가 제 첫 포트폴리오인데…" (P2)
- Theme 3: 크레딧 오기로 재업로드 (P3)
- Theme 7: 공개의 순간이 가장 큰 보상 (P1, P5)

#### Solutions

**Solution 4A: 자동 크레딧 생성기**
- Description: 신청 시 입력한 닉네임·역할·링크로 영상 엔딩 크레딧(텍스트/투명 PNG 시퀀스용 텍스트)과 유튜브 설명란 텍스트를 자동 생성, 참가자 본인 확인 단계 포함.
- Effort: S–M
- Riskiest Assumption: 편집자가 자동 생성 크레딧을 실제 영상에 쓴다.
- Assumption Test: 과거 합작 3건의 크레딧을 재생성해 편집자 3명에게 사용 의향 확인.

**Solution 4B: 크레딧 포트폴리오 프로필 + 배지**
- Description: 참여한 합작·역할·완주 이력이 프로필에 누적. "완주 n회" 배지가 다음 합작 지원 시 신뢰 지표.
- Effort: M
- Riskiest Assumption: 완주 이력이 주최자의 선발 판단에 실제로 쓰인다.
- Assumption Test: 주최자 5명에게 이력 있는/없는 지원서 목업 비교.

**Solution 4C: 공개일 워치파티**
- Description: 유튜브 임베드 기반 동시 시청 + 참가자 이름 띄우기 + 방송인 리액션 방송 링크.
- Effort: M
- Riskiest Assumption: 참가자가 유튜브 프리미어 대신 플랫폼 워치파티에 모인다.
- Assumption Test: 디스코드 스테이지 기반 수동 워치파티 1회 운영, 참석률 측정.

---

### Opportunity 5: 권리·규칙이 불명확해 시작부터 불안하다

**Description:** 음원·2차 창작·AI·수익화·연령 규칙이 공지 텍스트로만 존재해 확인되지 않는다.
**Impact Potential:** Medium (발생 빈도는 낮지만 발생 시 치명적)
**Confidence:** Medium

**Evidence:**
- Theme 5: AI 그림 혼입 우려 (P1), 곡 수익화 애매함 (P8), 가이드 미열람 (P4)

#### Solutions

**Solution 5A: 합작 규칙 카드**
- Description: 개설 시 음원 출처/허락 여부, 2차 창작 가이드 링크, AI 사용 정책(기본값: 금지), 수익화 여부, 공개 플랫폼을 필수 선택. 참가자는 신청 시 항목별 동의, 동의 기록 저장.
- Effort: S
- Riskiest Assumption: 구조화된 동의가 텍스트 공지보다 사고를 줄인다.
- Assumption Test: 규칙 카드 목업으로 참가자 인지도(퀴즈 정답률) 비교.

**Solution 5B: 연령별 보호 정책**
- Description: 만 14세 미만 가입 제한, 미성년자 DM 제한·연락처 비공개 기본값, 유상 거래는 성인(또는 법정대리인 동의)만.
- Effort: S–M
- Riskiest Assumption: 연령 확인 마찰이 10대 참가자 이탈을 크게 일으키지 않는다.
- Assumption Test: 가입 플로우 프로토에서 연령 확인 단계 이탈률 측정.

---

## Prioritization

### Current Focus

**Priority Opportunity:** O1 + O2 (주최자 진행 부담 + 이탈) → 완주율에 가장 직접적
**Priority Solution:** 1A 구간 배정 보드 + 2A 익명 반납 + 4A 자동 크레딧 + 5A 규칙 카드 (= 컨셉 A "합작소"의 MVP)
**Rationale:** 주최자는 혼자서도 가치를 얻는 단일 사용자 도구라 콜드스타트가 없다. 주최자 1명이 참가자 15–40명을 데려오므로 획득 효율이 가장 높다. O3(작은 방송인)는 미션의 핵심이지만 근거가 가장 약하므로 3B 컨시어지 테스트로 병행 검증한다.

### Opportunity Ranking

점수 = Impact(H=3, M=2, L=1) × Confidence(H=3, M=2, L=1) ÷ Effort(L=1, M=2, H=3). 중간값(L–M 등)은 0.5 단위로 계산.

| Rank | Opportunity | Impact | Confidence | Effort | Score | 연결 컨셉 |
|------|-------------|--------|------------|--------|-------|-----------|
| 1 | O2 이탈·대타 | H | M | L | 6.0 | A, C |
| 2 | O1 진행 관리 | H | M | M | 3.0 | A |
| 3 | O4 크레딧·이력 | M | M | M | 2.0 | A, C |
| 4 | O5 권리·규칙 | M | M | L | 4.0 → 기반 기능으로 MVP 포함 | 공통 |
| 5 | O3 작은 방송인 통로 | H | L–M | M–H | 1.8 (근거 보강 후 재평가) | B, C |

> O5는 점수상 2위권이지만 독립 기능이 아니라 모든 컨셉의 **기반 요구사항**이므로 순위 대신 "공통 필수"로 처리한다.

### Parking Lot

- 오리지널 곡 매칭(작곡가 ↔ 합작): 음원 권리 구조 정리 이후
- 라이브2D/3D 모션 리소스 마켓: 범위 과대, 기존 마켓 다수
- AI 기반 컷 스타일 일관성 보정: 동인계 AI 반감이 커서 브랜드 리스크
- 해외(일본·영어권) 진출: 국내 PMF 이후

---

## Experiments Backlog

| Solution | Assumption | Test Method | Success Criteria | Status |
|----------|------------|-------------|------------------|--------|
| 1A 배정 보드 | 시트보다 빠르고 선호된다 | Figma 프로토 시연 (주최자 5) | 5명 중 4명 이상 "다음 합작에 쓰겠다" | Planned |
| 2A 익명 반납 | 반납이 잠수를 대체한다 | 진행 중 합작 2건 구글폼 시범 | 이탈 중 반납 비율 50% 이상 | Planned |
| 4A 자동 크레딧 | 편집자가 실제로 쓴다 | 과거 크레딧 재생성 (편집자 3) | 3명 모두 수정 5분 이내 사용 가능 | Planned |
| 3A 요청 카드 | 방송인이 거부감 없이 등록 | 랜딩 노출 (방송인 10+) | 대기 신청 30% 이상 | Planned |
| 3B 시즌 합작 | 시즌 명분이 참여를 끈다 | 컨시어지 시즌 1회 | 합작 5개 중 4개 완주, 방송인 리액션 3건+ | Planned |
| 3C 유상 의뢰 | 소액 지불 의향 존재 | 가격 티어 랜딩 | 유료 티어 대기 신청 20% 이상 | Planned |

---

## Learning Log

| Date | Experiment | Result | Learning | Impact on Tree |
|------|------------|--------|----------|----------------|
| 2026-11-30 | (없음 — 트리 초안 작성) | — | 근거는 전부 가설 페르소나 | 실험 결과에 따라 O3 순위 재평가 예정 |

---

## Next Steps

- [ ] 주최자 5명·참가자 5명·방송인 6명 실인터뷰 (2026-12-20까지)
- [ ] 1A Figma 프로토타입 제작 및 시연 (2026-12-27까지)
- [ ] 2A 반납 폼 시범 적용할 진행 중 합작 2건 섭외
- [ ] 3B 컨시어지 시즌 합작 "작은 방송인 겨울 시즌" 기획 (2027-01 운영)

---

*This is a living document. Update as you learn from experiments and customer feedback.*
