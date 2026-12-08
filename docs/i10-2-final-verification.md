# I10-2 병합본 통합 검증과 발표 준비 상태

> **후속 기록(2026-12-09 KST):** 이 문서의 상태 및 수치는 I10-2 종료 당시의 역사적 기록이다. 이후 실제 iPhone Safari·PC 주요 업무, 건물 선택 추천, 추가 검증 및 로컬 자동화/빌드 결과는 [I10-3 후속 검증](i10-3-iphone-final-verification.md)에 기록했다. 당시 BLOCKED/NOT RUN 판정과 수치를 소급 수정하지 않는다.

**2026-12-06 KST. 격리 MySQL에서 발표 성공 조건 8/8을 통과했다. 전체 발표 승인은 보류한다.** 백엔드 v1.10 병합본에서 승인·취소 이중 성공은 0/30회였다. S9는 실제 409 직후 신청 목록과 집계를 다시 읽었다. 발표망의 두 ngrok 터널은 오프라인이었고, 실제 iPhone Safari와 캠퍼스 GPS는 기기 소유자의 리허설이 남았다.

| 범위 | 판정 | 확인한 결과 |
| --- | --- | --- |
| 백엔드 병합·전체 자동화 | PASS | 검증 브랜치와 병합본의 전체 Git 트리가 일치했다. 기존 143개와 MySQL 전용 17개가 모두 통과했다. |
| 실제 Spring Boot·격리 MySQL | PASS | 발표 시나리오 8/8, DB 강제 오류 롤백 2/2, 복수 신청·최종 상태·권한·알림 7종을 확인했다. |
| 프론트엔드·Chrome | PASS | 프론트엔드 테스트 71/71, 3종 모드 빌드, 실제 API 화면과 독립 데모를 여섯 너비에서 검증했다. |
| 공유 MySQL·공유 업로드·발표망 | BLOCKED | 기존 두 ngrok 주소가 HTTP 404 `ERR_NGROK_3200`을 반환했다. 새 주소 및 발표용 쓰기 승인 범위는 전달되지 않았다. |
| 실제 iPhone Safari·캠퍼스 GPS | NOT RUN | 기기 소유자가 독립된 두 학생 세션으로 수행할 절차와 결과표를 준비했다. [실기기 점검표](i10-iphone.md) |
| 전체 발표 승인 | BLOCKED | 발표망과 실기기에서 두 학생의 전달이 완료된 결과를 확인한 뒤 결정한다. |
| 프론트엔드 GitHub 반영 (I10-2 검증 종료 시점) | NOT RUN | 당시에는 격리 검증까지 마치고 22개 변경 파일을 로컬에 보존했다. 이후 발표 후보 반영 여부는 프론트엔드 `main`의 커밋 이력에서 확인한다. |

## 검증한 코드와 환경

| 대상 | 기준 |
| --- | --- |
| 프론트엔드 | 로컬 HEAD와 원격 `main` 모두 `8bf4aa304d1d83949aff758ad7b8b8a15c83cb3c`. 시작 시 기존 수정 10개·미추적 11개를 포함한 작업 트리를 사용했다. [프론트엔드 기준 커밋](https://github.com/developer-sw/hanseo-lost-found-frontend/commit/8bf4aa304d1d83949aff758ad7b8b8a15c83cb3c) |
| 백엔드 | 원격 `main`은 `9cd087bad75c39486f14f35da770588c685c6a65`. 첫 부모는 기존 `983dcf1b57bd926a02a38f293afdb8efffde1613`, 둘째 부모는 I10-1 검증본 `3783d492b15f04604d972a84f8dc4d727f16efdc`다. [병합 커밋](https://github.com/benerd03/HS-Lost-Find-Back/commit/9cd087bad75c39486f14f35da770588c685c6a65) |
| 병합 동일성 | `git merge-base --is-ancestor` 종료 코드 0. 검증본과 병합본의 트리 SHA는 모두 `b5984afc306e9899b3372dcab57dbd53c4e43e10`. 파일 차이 0개. 기존 v1.9 대비 변경은 관리자·학생 서비스, 신청 저장소, MySQL 테스트, README, API 명세의 6개 파일이다. |
| DB | 루프백 전용 Docker MySQL 8.4.11, 각 스키마의 12개 테이블 모두 InnoDB. 글로벌·테스트 세션 모두 `REPEATABLE-READ`. 자동화, 세션 관찰, 최종 시연에 서로 다른 빈 스키마를 만들었다. |
| 실행 환경 | Windows, Java 21.0.11, Spring Boot 3.5.16, Gradle 9.8.2, Node 24.18.0, npm 11.16.0, Vite 8.3.8, Chrome 158.0.8127.108. 병합 SHA를 임시 복제본에 체크아웃해 JAR를 빌드했다. |

관리자 승인·거절과 학생 신청·취소는 먼저 습득물 행을 잠그고, 같은 물품의 신청을 ID 순으로 잠금 조회해 상태를 확인한다. 신청 조회의 잠금은 `PESSIMISTIC_WRITE`다. 승인 시 연결된 분실 신고도 잠근다. v1.10의 요청·응답·오류 코드 계약은 v1.9와 같다. [관리자 승인·거절](https://github.com/benerd03/HS-Lost-Find-Back/blob/9cd087bad75c39486f14f35da770588c685c6a65/src/main/java/kr/ac/hanseo/lostfound/admin/AdminClaimService.java#L135) · [학생 신청·취소](https://github.com/benerd03/HS-Lost-Find-Back/blob/9cd087bad75c39486f14f35da770588c685c6a65/src/main/java/kr/ac/hanseo/lostfound/claim/ClaimService.java#L50) · [신청 잠금 조회](https://github.com/benerd03/HS-Lost-Find-Back/blob/9cd087bad75c39486f14f35da770588c685c6a65/src/main/java/kr/ac/hanseo/lostfound/claim/ClaimRequestRepository.java#L93) · [API 명세 v1.10](https://github.com/benerd03/HS-Lost-Find-Back/blob/9cd087bad75c39486f14f35da770588c685c6a65/API_SPEC.md)

## MySQL 경합과 롤백

병합으로 추가된 파일 차이가 0개여서 전용 테스트의 기본값 `MYSQL_TEST_ROUNDS=30`을 사용했다. JUnit XML 기준 15개 클래스 160/160, 실패·오류·스킵 0이다. 기존 143개는 기본 테스트 환경의 H2 통합 검사와 단위 검사다. 실제 MySQL 전용 17개는 반복 HTTP 경합 4종과 처리·커밋 순서를 제어한 사례 13개를 포함한다. I10-1의 520쌍은 이전 검증 기록이며 이번 반복 횟수는 **120쌍**이다. [원본 MySQL 테스트](https://github.com/benerd03/HS-Lost-Find-Back/blob/9cd087bad75c39486f14f35da770588c685c6a65/src/test/java/kr/ac/hanseo/lostfound/claim/MySqlClaimRaceTest.java) · [I10-1 측정값](i10-1-mysql-concurrency.md)

| 반복 조건 | 병합본 30회 결과 |
| --- | --- |
| 동일 신청 승인·취소 | 승인 성공 19회, 취소 성공 11회. 매회 HTTP 200 한 건과 409 `CLAIM_NOT_PENDING` 한 건. |
| 다른 두 신청의 동시 승인 | A 성공 15회, B 성공 15회. 매회 200/409 `OWNER_ALREADY_CONFIRMED`, 승인 주인과 전달 각 1건. |
| 서로 다른 두 대기 신청 취소 | 30회 모두 200/200. 두 신청 `CANCELLED`, 마지막 대기가 사라지면 물품 `STORED`. |
| 동일 신청 거절·취소 | 거절 성공 11회, 취소 성공 19회. 매회 200/409. |

별도 SQL 연결로 다음 값을 확인했다. 자동화 스키마에는 물품 133건·신청 267건·전달 56건, 최종 시연·추가 검증 스키마에는 물품 16행·신청 8건·전달 3건이 있었다. 후자의 물품 행 수에는 소프트 삭제한 검증 물품 1개가 포함된다. 두 스키마 모두 중복 승인·중복 전달·잘못 연결된 전달·상태가 어긋난 습득물·잘못된 승인/거절 알림이 0건이었다. 같은 MySQL 인스턴스의 누적 행 잠금 대기는 134, 데드락과 잠금 시간 초과는 각각 0이었다.

| 전용 DB에서 강제로 실패시킨 지점 | 실제 응답 | 별도 연결로 대조한 전후 상태 |
| --- | --- | --- |
| 승인 절차 후반의 `HANDOVER_STARTED` 알림 INSERT | HTTP 500 `INTERNAL_ERROR` | 두 신청 모두 `PENDING`, 물품 `CLAIM_REQUESTED`, 연결 신고 `OPEN`, 전달 0, 전체 알림 17→17. |
| 수령완료 시 전달 상태를 `DONE`으로 바꾸는 UPDATE | HTTP 500 `INTERNAL_ERROR` | 신청 `APPROVED/REJECTED`, 물품 `AWAITING_PICKUP`, 연결 신고 `CLOSED`, 전달 `WAITING`, 전체 알림 20→20. |

실패를 주입한 트리거는 해당 검증 물품·전달에만 적용했다. 제거 후 승인과 수령완료가 각각 200으로 성공했고, 최종 트리거 수는 0이었다.

발표 8단계 직후에는 관리자 수령완료 건수가 2건이었다. 추가 검증 물품의 수령완료 복구까지 마친 뒤의 A1 캡처에서는 3건이다.

## 발표 성공 조건 8개

학생 A·학생 B·습득자·관리자를 독립 Chrome 세션으로 로그인했다. 최종 시연은 새 시드에서 1번부터 8번까지 이어서 실행했다. 같은 출처의 Vite 프록시를 통한 실제 HTTP 응답, 화면 표시 및 별도 MySQL 연결에서 읽은 업무 상태를 대조했다.

사전 실행에서 검증 도구가 S4의 신청 링크와 승인 응답의 중첩 필드 `handover.handoverId`를 잘못 참조해 멈췄다. 도구를 실제 UI와 DTO에 맞추고 새로운 빈 시연 DB에서 전체 순서를 다시 실행했다. 아래 수치는 그 연속 실행에서 얻은 값이다.

| 순서 | 조작 | 관찰 결과 |
| --- | --- | --- |
| 1 | 홈 → 분실 신고 → 자동 매칭 | 학생 검색 가능 13건, 관리자 전체 14건. 홈 최근 3건·서버 사진 표시. 신고 POST 201, DB `OPEN`. S4에 에어팟 프로 90점 → 에어팟 맥스 60점 → 갤럭시 버즈2 60점. |
| 2 | 습득물 검색 | 지갑 키워드 3건 → 지갑·카드 추가 2건 → 연암도서관 추가 1건. S7에서 뒤로 돌아오면 검색 조건 유지, 초기화하면 13건. |
| 3 | 두 학생이 같은 에어팟에 신청 | A는 S4에서 분실 신고 연결, B는 S7에서 미연결. 201 두 건과 서로 다른 신청 ID. DB `PENDING` 2건, 물품 `CLAIM_REQUESTED`, 습득자 접수 알림 2건. |
| 4 | 관리자가 두 증빙을 비교하고 A 확정 | 승인 200, A `APPROVED`, B `REJECTED`, 물품 `AWAITING_PICKUP`, 분실 신고 `CLOSED`, 전달 `WAITING` 1건. 기존 화면에 머문 A와 습득자가 약 29.75초 뒤 같은 전달을 발견했다. B의 전달 조회는 403. |
| 5 | 습득자가 인문사회관에서 먼저 이동 가능 | 준비 POST 200, DB에는 습득자 기한만 설정되고 전달은 `WAITING`. 약 5.01초 뒤 A 화면에서 상대 준비를 확인했다. |
| 6 | 주인이 연암도서관에서 이동 가능 | POST 200·DB `PLACE_SET`. 추천 방식 `WALK_GRAPH`, 양측 같은 **학군단(ROTC)**. 주인 125초·습득자 129초, 두 화면의 내 시간·상대 시간 모두 **약 3분**. |
| 7 | 주인이 ‘받았어요’ → 수령완료 | HTTP 200·DB `DONE / COMPLETED / CLAIMED`. 관리자 완료 건수 1→2, A2·A3·A4 및 S9 이력 반영. 해당 물품이 검색·매칭에서 제외됐다. |
| 8 | 학생·관리자·제3자 권한 확인 | 학생의 관리자 화면에 접근 제한, 관리자 API 403 `FORBIDDEN`. 비로그인의 관리자·습득물 조회 401 `LOGIN_REQUIRED`. 관리자의 학생 전용 조회와 다른 학생의 분실 신고·전달 접근은 403. |

**S9 실제 충돌.** A가 취소 확인창을 연 뒤 관리자가 먼저 확정했다. A의 취소 PATCH 1회가 409 `CLAIM_NOT_PENDING`을 반환했다. `/api/me/claims`와 `/api/me/summary`가 자동으로 200이 되었고 Escape로 창을 닫은 뒤 승인 카드와 실제 전달 링크를 확인했다. 별도 검증 물품의 390px 화면에서는 관리자 거절 후 학생 취소가 409를 반환했다. 두 GET이 성공했고 ‘닫기’를 누르면 `REJECTED` 카드가 보였다. 두 경우 모두 과거 취소 버튼이 사라졌다.

## 추가 업무와 화면 회귀

| 범위 | 검증 결과 |
| --- | --- |
| 인증 | 합성 학생 회원가입 201, 가입 직후 비로그인 401. 로그인 200·HttpOnly 세션 쿠키, 새로고침 뒤 같은 사용자, 로그아웃 200·후속 조회 401. 같은 브라우저의 다른 탭도 로그인 안내로 전환됐다. |
| 습득 신고·사진 | 실제 S5에서 JPEG·PNG 각각 201. S7 확대·서버 사진 GET 200, 원본과 MIME·바이트 일치. 등록자 `own-item`, 다른 학생 검색 성공. S9에서 JPEG를 PNG로 교체한 뒤 바이트를 다시 확인했다. 다른 테스트 물품을 삭제한 뒤 상세 404·검색 0건. Chrome에서 HEIC·HEIF 확장자와 MIME으로 입력한 파일은 지원 형식 안내와 함께 제한됐고, 등록 POST는 0건이었다. |
| 분실 신고·수령 신청 관리 | S9 수정·종료·삭제 200, 종료 `CLOSED`, 삭제 후 404. 별도 물품에서 마지막 대기 신청을 개별 거절하거나 취소한 뒤 물품은 모두 `STORED`, 신청 이력은 각각 `REJECTED`, `CANCELLED`였다. |
| 알림 | 이번 시연의 업무 ID에 연결된 `CLAIM_RECEIVED`, `CLAIM_APPROVED`, `CLAIM_REJECTED`, `HANDOVER_STARTED`, `HANDOVER_READY`, `HANDOVER_PLACE_SET`, `HANDOVER_DONE`을 확인했다. 습득자 미읽음 9→개별 읽음 후 8→전체 읽음 후 0. 새로고침 뒤 기존 목록 9건 유지. 별도 390px 학생 화면에서도 관련 화면 이동과 개별·전체 읽음 PATCH 200, 0건 배지 숨김 및 이력 유지를 확인했다. |
| Chrome GPS 모드 | 공개 시드의 건물 입구 위치를 브라우저에 주입했다. 권한 거부 시 준비 POST 0건, 허용·재시도 후 서로 다른 학생 세션의 실제 준비 POST가 각각 200. `WAITING → PLACE_SET`, 양측 동일한 보행 그래프 추천, 다시 정하기 `WAITING`, 수령완료 `DONE`을 확인했다. |
| Chrome 반응형 | **375·390·430·768·1280·1440px**에서 홈, 검색·상세, 신고 폼, S9·S10, 알림·오류 화면을 확인했다. 측정한 화면의 가로 넘침 0, 휴대폰 하단 메뉴와 마지막 조작 버튼에 접근 가능. 실제 상세 404와 브라우저에서 주입한 검색 503을 구분했고, 503 뒤 재시도 버튼으로 실제 GET 200과 목록을 복구했다. |
| 관리자 화면 | 여섯 너비에서 A1의 서버 집계, A2 완료 물품·상세, A3 완료/거절 신청 이력, A4 완료 전달의 장소·상세를 확인했다. |
| 독립 데모 | `VITE_DATA_MODE=demo` 개발 서버에서 같은 여섯 너비로 S1~S10·A1~A4를 열고 S8 미리보기를 조작했다. 개발용 `/handover/demo` 및 `/admin/demo` 경로를 포함한다. 총 90개 화면·모달 관찰에서 업무 `/api` 요청 0건, 페이지 예외 0건. |

## 재실행과 발표 환경

- 프론트엔드에서 `npm ci`, `npm test` 71/71, `npm run lint`, 기본 `npm run build`, `npm run dev` 및 `git diff --check`를 확인했다. 독립 데모, API GPS, API 건물 선택도 각각 빌드했다. 루트 manifest와 잠금 파일의 개발·런타임 의존성이 일치하고 `jsdom@31.0.1`은 개발 전용이다.
- 병합 SHA의 백엔드를 별도 디렉터리에 체크아웃한다. 폐기 가능한 루프백 MySQL에 빈 테스트 스키마와 별도 시연 스키마를 만들고 기준 DDL을 적용한다. `MYSQL_TEST_URL`·`MYSQL_TEST_USER`·`MYSQL_TEST_PASSWORD`를 테스트 DB로, `MYSQL_TEST_ROUNDS=30`으로 지정해 같은 셸에서 `.\gradlew.bat --offline --no-daemon --max-workers=2 --console=plain bootJar test`를 실행했다. 전용 URL이 누락되면 MySQL 17개가 스킵되므로 JUnit의 실행·스킵 수를 함께 확인한다.
- 실제 화면은 별도 시연 DB·업로드 폴더를 사용하는 JAR와 Vite로 확인했다. API 모드는 `VITE_DATA_MODE=api`, `ENABLE_DEV_API_PROXY=true`, `DEV_API_PROXY_TARGET`을 해당 루프백 Spring 출처로 설정한 프로세스로 실행했다. 위치 모드는 `building`과 `gps`를 나눴다. 독립 데모는 프록시를 끈 Vite를 사용했다. 프론트엔드 ngrok 허용 호스트와 저장소의 환경 설정은 기존 값을 유지했다.
- 공유 백엔드의 공개 `/api/categories`와 프론트엔드 홈을 인증 없는 GET으로 확인했다. 두 주소 모두 404 `ERR_NGROK_3200`이었다. 공유 MySQL·업로드 쓰기와 발표 데이터 초기화는 수행하지 않았다. 다음 리허설은 팀이 발표용 DB와 업로드 폴더·허용 작업을 지정하고 두 주소에서 정상 화면과 JSON을 확인한 뒤 시작한다. [발표용 프론트엔드](https://implement-tableware-staunch.ngrok-free.dev/) · [공유 백엔드 카테고리](https://urgency-shininess-those.ngrok-free.dev/api/categories) · [발표 운영 순서](i10-rehearsal.md)
- **도보 시간.** 사용자와 확인한 검증 기준은 명세의 분 단위 올림과 UI의 ‘약 3분’이다. 백엔드 대본에는 125초·129초를 여전히 ‘약 2분’으로 표기한다. 대본 수정은 팀 협의 항목이다. [명세의 표시 단위](https://github.com/benerd03/HS-Lost-Find-Back/blob/9cd087bad75c39486f14f35da770588c685c6a65/API_SPEC.md#L429) · [병합본 시연 대본](https://github.com/benerd03/HS-Lost-Find-Back/blob/9cd087bad75c39486f14f35da770588c685c6a65/docs/DEMO_SCENARIO.md#L36)
- **세션 정책.** 병합본 기본 30분 설정에서 서로 다른 실제 세션 쿠키 3개를 발급받고, 동일한 30분 11초 동안 HTTP 요청 조건만 바꿨다. 무요청 세션의 마지막 `GET /api/auth/me`는 **401 `SESSION_EXPIRED`**였다. 30초마다 미읽음 수를 조회한 세션(60회)과 5초마다 진행 중인 전달을 조회한 세션(359회)은 모두 **200**이었다. 이 구간의 주기 요청은 격리 HTTP 검증기로 실행했다. 실제 브라우저에서 관찰한 갱신 시간은 위 시연 4·5번에 기록했다. 자동 조회를 사용자 활동으로 인정할지는 팀 협의 항목이며, 현 정책과 프론트엔드의 조회 주기를 유지했다. [세션 계약](https://github.com/benerd03/HS-Lost-Find-Back/blob/9cd087bad75c39486f14f35da770588c685c6a65/API_SPEC.md#L43)

## 로컬 변경 파일

이번 단계에서 편집한 파일은 `README.md`, `docs/i10-rehearsal.md`, `docs/i10-iphone.md`와 새 문서 `docs/i10-2-final-verification.md`다. 기능 수정이 필요한 오류는 이번 격리 검증에서 발견되지 않았다.

| Git 상태 | 전체 작업 트리의 경로 |
| --- | --- |
| 기존 추적 파일 수정 10개 | `README.md`, `docs/api-v1.9-integration.md`, `package.json`, `package-lock.json`, `src/components/MyActivityConfirmDialog.tsx`, `src/components/NotificationBell.tsx`, `src/components/NotificationList.tsx`, `src/pages/MyActivityPage.tsx`, `src/styles/notifications.css`, `tests/notification-session.test.mjs` |
| 최초 I10·I10-1·S9의 미추적 파일 11개 | `docs/i10-api.md`, `docs/i10-browser.md`, `docs/i10-claim-race-backend-request.md`, `docs/i10-claim-race-message.md`, `docs/i10-database.md`, `docs/i10-iphone.md`, `docs/i10-network.md`, `docs/i10-rehearsal.md`, `docs/i10-verification.md`, `docs/i10-1-mysql-concurrency.md`, `tests/student-claim-conflict.test.mjs` |
| I10-2에서 새로 작성한 미추적 파일 1개 | `docs/i10-2-final-verification.md` |

원래 v1.9의 이중 성공 실측, v1.10 수정 브랜치의 520쌍, S9 보완 전후 결과는 각각 당시 커밋의 기록으로 보존했다. [최초 I10 결과](i10-verification.md) · [I10-1 및 S9 후속 결과](i10-1-mysql-concurrency.md)

화면 캡처와 JUnit·HTTP·SQL 요약은 저장소 밖의 로컬 검증 자료에 보관한다. 22개 변경 경로에서 세션 쿠키 값·개인 키·토큰·실측 좌표로 보이는 패턴을 점검했다. 빌드 산출물, 업로드 파일, 전용 DB, 임시 스크립트와 환경 파일은 Git 변경 목록에 없다.
