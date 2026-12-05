# I10-1 · 백엔드 v1.10 승인·취소 경합 MySQL 재검증

**2026-12-05 KST · 백엔드 수정 커밋 `3783d49`의 main 병합을 권장한다. 최종 발표 승인은 보류한다.** 기존 오류는 v1.9에서 3/3회 발생했다. v1.10의 실제 HTTP 승인·취소 130회에서는 매번 200 한 건과 409 한 건이었고, 독립 SQL에서 취소 신청에 연결된 전달은 0건이었다. 수정 브랜치에서 정상 시연 8/8과 DB 강제 롤백 2/2를 통과했다. 학생 S9에서 충돌 안내를 닫으면 과거 상태가 남는 화면 문제는 두 백엔드 버전에서 모두 확인했다.

## 검증 대상과 환경

| 대상 | 검증 기준 |
| --- | --- |
| 프론트엔드 | 로컬 `main`·원격 `main` 모두 `8bf4aa304d1d83949aff758ad7b8b8a15c83cb3c`. 기존 I10 로컬 변경 15개 경로를 포함한 같은 프론트엔드로 두 서버를 비교했다. |
| 백엔드 원격 `main` | `983dcf1b57bd926a02a38f293afdb8efffde1613`, API v1.9 |
| 백엔드 원격 `claude/hopeful-goodall-29gmm9` | `3783d492b15f04604d972a84f8dc4d727f16efdc`, API v1.10. 위 `main`의 직접 자식 1커밋, 변경 6개 파일. 종료 전 원격 SHA를 다시 확인했다. |
| 실제 DB | Docker MySQL **8.4.11**, 스키마당 테이블 12개 모두 **InnoDB**. `@@global.transaction_isolation`과 `@@session.transaction_isolation` 모두 **`REPEATABLE-READ`**. 기준 DDL로 생성하고 Spring이 스키마를 검증했다. |
| 수정 브랜치 환경 | 전용 컨테이너의 루프백 19337. 기본 30회, 확장 100회, 브라우저용 DB를 분리했다. Spring 18101, Vite 15101. |
| 기존 main 대조 환경 | 별도 컨테이너의 루프백 19338, 별도 DB·업로드 디렉터리. Spring 18102, Vite 15102. 기존 3306 서비스는 그대로 유지했다. |
| 실행 도구 | Windows, OpenJDK 21.0.11, Java 17 컴파일 대상, Spring Boot 3.5.16, Gradle Wrapper 9.8.2, Node.js 24.18.0, npm 11.16.0, Chrome 158.0.8127.108. |

학생 A·학생 B·습득자·관리자는 실제 로그인 폼에서 서로 다른 Chrome 컨텍스트로 인증했다. Vite 개발 프록시는 프로세스 환경변수로 해당 루프백 Spring에 연결했다. 독립 데모 검증은 프록시를 껐다. 기존 `.env`와 ngrok 허용 설정은 보존했다. [프론트엔드 기준](https://github.com/developer-sw/hanseo-lost-found-frontend/commit/8bf4aa304d1d83949aff758ad7b8b8a15c83cb3c) · [백엔드 변경 6개 파일](https://github.com/benerd03/HS-Lost-Find-Back/compare/983dcf1b57bd926a02a38f293afdb8efffde1613...3783d492b15f04604d972a84f8dc4d727f16efdc)

## 최초 오류와 수정 원리

| 근거 | 승인·취소 결과 | 커밋 뒤의 데이터 |
| --- | --- | --- |
| **v1.9 · I10 당시 실측** | 같은 신청을 동시에 처리한 3/3회에서 승인 200, 취소 200 | `CANCELLED` 신청, `AWAITING_PICKUP` 물품, `WAITING` 전달 1건, 승인 관련 알림 2건 |
| **v1.9 · 이번 순차 대조** | 승인 완료 뒤 취소 409, 취소 완료 뒤 승인 409. 각각 `CLAIM_NOT_PENDING` | 승인 우선 `APPROVED / AWAITING_PICKUP / 전달 1`, 취소 우선 `CANCELLED / STORED / 전달 0`. 기존 3/3의 출처는 이전 I10이다. 이번 대조 서버에서는 선행 응답 후 다음 요청을 보냈다. |
| **v1.10 · 이번 실제 동시 HTTP** | 승인 우선 59회, 취소 우선 71회. 두 요청 모두 200인 경우 0/130 | 승인 시 한 명만 `APPROVED`, 전달 1건. 취소 시 `CANCELLED`, 전달 0건. 다른 `PENDING`의 유무에 따라 물품 상태를 별도로 확인했다. |

기존 서비스에서도 잠금 전에는 습득물 ID만 스칼라로 읽었다. 그 뒤 습득물 행은 잠갔지만, 신청 상태와 다른 대기 신청은 일반 조회로 판단했다. 독립 MySQL의 업무 테이블과 분리한 숫자 한 행으로 읽기 방식을 확인했다. 첫 조회값 1, 다른 연결의 변경 커밋 후 같은 트랜잭션의 일반 조회값 1, 잠금 조회값 2였다. 이 결과와 소스 차이는 이전 스냅숏으로 판단한 원인과 일치한다. 최초 3회의 개별 SQL 시간표나 JPA 1차 캐시 적중 여부는 당시 기록으로 확정할 수 없다. [최초 DB 실측](i10-database.md) · [기존 오류 분석](i10-claim-race-backend-request.md) · [MySQL 8.4 트랜잭션 격리](https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-isolation-levels.html)

- `AdminClaimService.approve/reject/lock`은 습득물 행을 먼저 잠그고 그 물품의 신청을 ID 순으로 잠금 조회한다. 현재 주인·대기 여부, 자동 거절 대상, 마지막 거절 후 상태를 같은 목록에서 판단한다. 승인한 신청의 연결 분실 신고도 잠근 후 `OPEN`일 때 닫는다. 전달 저장과 알림 생성은 같은 트랜잭션에 속하고 `NotificationService.notify`는 `MANDATORY`다. [관리자 서비스](https://github.com/benerd03/HS-Lost-Find-Back/blob/3783d492b15f04604d972a84f8dc4d727f16efdc/src/main/java/kr/ac/hanseo/lostfound/admin/AdminClaimService.java#L65) · [알림 트랜잭션](https://github.com/benerd03/HS-Lost-Find-Back/blob/3783d492b15f04604d972a84f8dc4d727f16efdc/src/main/java/kr/ac/hanseo/lostfound/notification/NotificationService.java#L25)
- `ClaimService.create/cancel`도 습득물 → 해당 신청 목록 순서다. 중복·신청자 본인·취소 가능 여부와 마지막 대기 건수를 잠금 조회한 엔티티로 판단한다. 경합하는 네 경로에서 잠금 전 신청 엔티티를 적재하는 호출은 발견되지 않았다. `ClaimRequestRepository.lockAllOfFoundItem`은 `PESSIMISTIC_WRITE`다. 컨트롤러·DTO·오류 코드·DDL 변경은 없고 프론트엔드 요청을 그대로 사용할 수 있다. [학생 서비스](https://github.com/benerd03/HS-Lost-Find-Back/blob/3783d492b15f04604d972a84f8dc4d727f16efdc/src/main/java/kr/ac/hanseo/lostfound/claim/ClaimService.java#L49) · [신청 잠금 쿼리](https://github.com/benerd03/HS-Lost-Find-Back/blob/3783d492b15f04604d972a84f8dc4d727f16efdc/src/main/java/kr/ac/hanseo/lostfound/claim/ClaimRequestRepository.java#L93) · [API 명세 v1.10](https://github.com/benerd03/HS-Lost-Find-Back/blob/3783d492b15f04604d972a84f8dc4d727f16efdc/API_SPEC.md)
- 잠금 범위에는 한 물품의 과거 신청도 포함된다. 대표 조회 `EXPLAIN`은 `idx_claim_item_status`, `ref`, 추정 2행과 정렬을 보였다. 해당 물품에 신청 이력이 많이 누적될 때의 비용은 별도 부하시험 대상이다. `LostItemService.delete`는 분실 신고를 먼저 잠그고 조건에 따라 신청 연결을 정리한다. 이 경로와의 교차 부하까지 이번 17개 테스트가 보장하지는 않는다. [분실 신고 삭제 경로](https://github.com/benerd03/HS-Lost-Find-Back/blob/3783d492b15f04604d972a84f8dc4d727f16efdc/src/main/java/kr/ac/hanseo/lostfound/lostitem/LostItemService.java#L79)

## 자동화와 반복 횟수

| 독립 실행 | JUnit 또는 실행기 결과 | 판정 |
| --- | --- | --- |
| 기본 Gradle `test`, MySQL 전용 URL 미설정 | 160개 발견. 기존 14개 클래스 143개 통과, 오류·실패 0. MySQL 전용 17개는 조건부 스킵. | PASS · 기존 143개 |
| 전용 URL 설정, `MYSQL_TEST_ROUNDS=30` | `MySqlClaimRaceTest` 17/17, 오류·실패·스킵 0. JUnit 클래스 27.199초. | PASS |
| 별도 빈 DB, `MYSQL_TEST_ROUNDS=100` | 같은 17/17, 오류·실패·스킵 0. JUnit 클래스 40.271초. | PASS |
| 프론트엔드 | `npm test` 63/63, 실패·스킵 0. `npm run lint`, 기본 `npm run build`, 데모·API GPS·API 건물 선택 빌드와 `git diff --check` 통과. `npm run dev`를 통해 실제 Spring JSON과 업로드 사진 조회. | PASS |

두 전용 실행 모두 원본 Gradle Wrapper에 `test --tests "*MySqlClaimRaceTest" --rerun-tasks`를 사용했다. `MYSQL_TEST_URL`, `MYSQL_TEST_USER`, `MYSQL_TEST_PASSWORD`는 전용 컨테이너 연결로 주입했다. 각 실행의 JUnit XML에서 테스트 이름·건수·스킵과 표준 출력의 결과 분포를 읽었고 HTML 리포트도 생성됐다. 전용 클래스는 선행 서비스 트랜잭션을 제어하는 13개 사례와 실제 HTTP 두 요청을 반복하는 4개 사례로 구성된다. 전자의 후행 요청은 실제 HTTP다. [원본 테스트](https://github.com/benerd03/HS-Lost-Find-Back/blob/3783d492b15f04604d972a84f8dc4d727f16efdc/src/test/java/kr/ac/hanseo/lostfound/claim/MySqlClaimRaceTest.java#L60)

| 반복 경합 | 30회 | 100회 | HTTP 및 DB 판정 |
| --- | --- | --- | --- |
| 같은 신청 승인 / 취소 | 승인 승리 13, 취소 승리 17 | 승인 46, 취소 54 | 매회 200/409 `CLAIM_NOT_PENDING`, 최종 상태 위반 0 |
| 다른 신청 A / B 승인 | A 승리 11, B 승리 19 | A 44, B 56 | 매회 200/409 `OWNER_ALREADY_CONFIRMED`, 승인·전달 각 1 |
| 서로 다른 A / B 취소 | 둘 다 성공 30 | 둘 다 성공 100 | 매회 200/200, 둘 다 `CANCELLED`, 물품 `STORED`, 전달 0 |
| 같은 신청 거절 / 취소 | 거절 승리 15, 취소 승리 15 | 거절 49, 취소 51 | 매회 200/409, 선행 상태 보존. 다른 학생의 신청은 `PENDING` |

총 **520쌍**은 4종 × (30+100)이다. 같은 신청 승인·취소 **130쌍은 이 합계에 포함**된다. 결정적 13개 사례와 아래 보완 검증은 이 횟수에 합산하지 않았다.

## 처리 순서·DB·롤백

| 조건 | 실제 결과 |
| --- | --- |
| 승인 우선, 다른 대기 신청 있음 | A `APPROVED`, B `REJECTED`, 물품 `AWAITING_PICKUP`, `WAITING` 전달 1, 연결 신고 `CLOSED`. A 승인·B 거절·습득자 전달 시작 알림 각 1. A의 뒤이은 취소는 409. |
| 취소 우선 | 같은 신청 승인은 409. 다른 대기 신청이 있으면 `CLAIM_REQUESTED`, 없으면 `STORED`. 승인 실패 후 전달 0, 승인 알림 증가 0, 연결 신고 `OPEN`. |
| 다른 신청에 대한 취소·거절 | A 취소와 B 거절 모두 200, 마지막 대기 소진 후 `STORED`. B만 거절 알림을 받았다. B 취소 후 A 확정이면 B는 `CANCELLED`로 남고 B 거절 알림은 0. A 확정 후 B 취소는 409. |
| 승인과 신규 신청 | C 신청 우선이면 201 뒤 A 승인 200, B·C 자동 거절. A 승인 우선이면 C의 신규 신청 409 `CLAIM_CLOSED`. |
| 동일 신청에 대한 관리자 승인·거절 | 같은 신청을 두 작업으로 처리. 승인 200, 거절 409 `CLAIM_NOT_PENDING`, `APPROVED / AWAITING_PICKUP / WAITING` 한 건. |
| 별도 관리자 계정 | 원본 반복 검사는 같은 시드 관리자 계정의 독립 세션 둘을 사용한다. 보완 검사에서는 서로 다른 검증 관리자 ID로 로그인했다. 다른 학생 신청의 동시 승인 200/409 `OWNER_ALREADY_CONFIRMED`, 주인·전달 각 1, 승인·자동 거절·전달 시작 알림 총 3건. |
| 중복 신청·재신청 | 같은 학생의 동시 신청 201/409 `CLAIM_DUPLICATE`, 실제 신청 1행. 취소 후 및 거절 후 재신청도 각각 409 `CLAIM_DUPLICATE`. |
| 동시 수령완료 | 주인의 두 요청은 200/409 `HANDOVER_DONE`. `COMPLETED / CLAIMED / DONE`, 완료 알림 증가 1건. |

독립 연결에서 `performance_schema.data_lock_waits`와 `data_locks`를 조인했다. 같은 `found_item / PRIMARY / RECORD`에서 요청자 `WAITING`, 보유자 `GRANTED`가 동시에 보였다. 선행 연결을 해제한 후 정상 취소가 완료됐다. 원본 결정적 검사는 대기 중인 `FOR UPDATE`가 `processlist`에 있는지도 검사한다. 수정용 인스턴스 최종 누적 행 잠금 대기 **552**, 데드락 **0**, 잠금 시간 초과 **0**이었다. 이 계수는 해당 인스턴스 전체의 값이다.

| 수정용 스키마 | 물품 | 신청 | 전달 | 중복 승인·전달 / 잘못된 상태·연결 |
| --- | ---: | ---: | ---: | --- |
| 30회 | 133 | 267 | 50 | 모두 0 |
| 100회 | 413 | 827 | 153 | 모두 0 |
| 브라우저·보완 검증 | 26 | 19 | 9 | 모두 0 |

일부 전이에서는 직후 상태를 읽고, 실행을 마친 뒤 세 스키마 전체를 별도 SQL 연결로 검사했다.

- 물품당 `APPROVED`·전달이 각 1건 이하인지, `AWAITING_PICKUP`에 유효한 승인·활성 전달이 정확히 하나인지, `CLAIM_REQUESTED`에 대기 신청이 있는지, `STORED`에 승인·대기·전달이 없는지 확인했다. 완료 전달은 `COMPLETED`, 활성 전달은 `APPROVED`에 연결됐다.
- 실패한 신청만 연결된 신고의 잘못된 종료, 승인된 신고의 미종료, 유효한 전달·수신자가 없는 승인/시작 알림, 잘못된 거절 알림은 모두 0건이었다. 새 업무를 수행한 물품 559개(133+413+13)에서는 신청 접수·개별 거절·승인·시작·완료 알림의 예상 수와 실제 수를 대조해 누락과 중복 0건을 확인했다. 브라우저의 기존 시드 이력은 신규 알림 건수의 분모에서 제외했다.

해당 검사의 예로, 다음 조회가 세 스키마에서 각각 0을 반환했다. 전체 읽기 전용 SQL과 집계 출력은 로컬 증거 묶음의 `mysql-checks.sql`, `mysql-evidence.txt`에 있다.

```sql
SELECT COUNT(*) AS invalid_handover_links
FROM handover h
JOIN claim_request c ON c.claim_id = h.claim_id
WHERE (h.status IN ('WAITING', 'PLACE_SET') AND c.approval_status <> 'APPROVED')
   OR (h.status = 'DONE' AND c.approval_status <> 'COMPLETED');
```

| 격리 DB 강제 실패 지점 | 실제 HTTP | 실패 직후 독립 SQL |
| --- | --- | --- |
| 승인 마지막 `HANDOVER_STARTED` 알림 INSERT | 500 `INTERNAL_ERROR` | 두 신청 `PENDING`, 물품 `CLAIM_REQUESTED`, 신고 `OPEN`, 전달 0. 전체 알림 29→29. |
| 수령완료 시 전달 `DONE` UPDATE | 500 `INTERNAL_ERROR` | `APPROVED / REJECTED`, 물품 `AWAITING_PICKUP`, 전달 `WAITING`, 신고 `CLOSED`. 전체 알림 32→32. |

두 장애는 전용 DB에만 설치한 트리거로 주입했다. 해제 후 같은 업무가 완료됐고 검사 종료 시 트리거 0개였다. 원본 테스트의 서비스 트랜잭션 롤백 2건도 각 전용 실행에서 통과했다.

## 실제 Chrome 시연과 프론트엔드 회귀

| 시연 조건 | 수정 Spring + MySQL에서 확인한 결과 |
| --- | --- |
| 1. S3 → S4 | 에어팟 분실 신고 201. 에어팟 프로 90, 에어팟 맥스 60, 갤럭시 버즈2 60 순. |
| 2. S6 복합 검색 | 지갑 3건 → 지갑·카드 2건 → 연암도서관 1건. 모바일 카드 수와 `totalCount` 일치. |
| 3. S7·S8 복수 신청 | A는 실제 분실 신고를 연결, B는 같은 물품에 미연결 신청. 서로 다른 신청 2건 `PENDING`, 습득자 미읽음 접수 알림 2 증가. |
| 4. A3 확정·동일 전달 발견 | 두 증빙을 비교한 뒤 A 확정, B 자동 거절, A 신고 종료. 페이지 이동 없이 A의 S9와 습득자의 홈에 같은 전달이 **29.952초** 후 표시됐다. 거절 학생과 별도 취소 학생 모두 해당 전달 조회 403. |
| 5. 이동 가능 상태 | 습득자가 인문사회관을 선택한 후 A 화면에 상대 준비가 **5.478초** 후 반영됐다. 한쪽 준비에서 `WAITING`. |
| 6. 보행 그래프 | A가 연암도서관 선택. 양측 `PLACE_SET`, 학군단(ROTC), `WALK_GRAPH`. 서버 125초·129초, 두 화면 모두 약 3분. |
| 7. 수령완료·이력 | 주인이 ‘받았어요’ → 완료. S9 `COMPLETED`, A1 완료 1→2, A2 에어팟 프로 `CLAIMED`·전체 신청 2건, A3 이력, A4 `DONE`. 검색·매칭에서 해당 물품 제외, 시연 중 알림 7종 확인. |
| 8. 역할 제한 | 학생의 관리자 페이지에 접근 제한 화면. 동일 출처 관리자 API는 학생 403 `FORBIDDEN`, 비로그인 401. |

PC 1440px·모바일 390px에서 주인 확정, 신청 취소, 전달 장소와 완료 화면을 확인했다. S7에서 거절·취소한 계정의 실제 서버 사진과 비활성 신청 버튼, 관리자 개별 거절, 알림 화면 미읽음 집계도 확인했다. 독립 데모는 각 너비에서 학생·관리자 13개 경로와 S8 모달을 열었다. 두 번 모두 업무 `/api` 요청 0건, 페이지 예외 0건이었다.

검증 도구의 초기 실행에서는 로그인 경로를 `/account`로 맞추고, S8 성공 직후 페이지 이동으로 브라우저가 응답 본문을 폐기한 경우 관리자 GET으로 커밋된 신청을 확인한 뒤 계속했다. 빌드 중 Vite가 임시 출력의 글꼴을 감시하면서 `EBUSY`를 한 번 기록했다. 이후 실제 페이지 이동·사진 조회와 8단계 시연이 완료됐다.

### S9에서 확인한 기존 문제

| 같은 화면에서의 조작 | 결과 | 판정 |
| --- | --- | --- |
| 학생 취소 후 관리자가 열린 A3에서 승인 | POST 1회, 409 `CLAIM_NOT_PENDING`. 성공 안내가 없고 관리자 집계와 대기 목록을 자동 재조회한다. 처리된 신청의 관리 버튼이 사라지고 로그인은 유지된다. | PASS |
| 관리자 승인 후 학생이 열린 S9에서 취소 → ‘목록 다시 조회’ | PATCH 1회, 같은 409. 충돌 안내 후 `/api/me/claims`와 `/api/me/summary` GET이 모두 200. `APPROVED`로 갱신되고 취소 버튼이 사라진다. 세션 유지. | PASS |
| 같은 S9 안내에서 ‘닫기’만 선택 | v1.10, v1.9 순차 대조 모두 **DB는 `APPROVED`, 즉시 표시된 카드는 `PENDING`이며 ‘신청 취소’가 남음**. 닫기 자체로 목록 GET이 발생하지 않았다. 새로고침 시 올바른 상태로 복구됐다. | **FAIL · 기존 프론트엔드** |
| 전송 차단과 실제 409 비교 | 전송을 차단한 합성 사례는 결과 확인 불가 안내, PATCH 시도 1회·DB 변화 0. 실제 409는 ‘대기 중인 수령 신청만 취소할 수 있습니다’로 표시했다. 두 경우 모두 자동 재전송 0. | PASS |

최소 수정 범위는 S9의 충돌 처리다. `MyActivityConfirmDialog`에서 서버의 상태 충돌을 확인하면 모달의 열림 여부와 별개로 부모의 목록·집계를 무효화해 다시 읽도록 연결한다. 충돌 설명을 유지하면서 닫기·Escape·명시적 재조회 어느 경로로 나가도 오래된 취소 버튼이 남지 않는 회귀 검사 1개가 적절하다. 이번 변경은 검증 문서에 한정했다. [확인 모달](../src/components/MyActivityConfirmDialog.tsx) · [목록과 집계 갱신](../src/pages/MyActivityPage.tsx)

## 병합 의견과 후속 검증

백엔드 팀원에게 전달할 요약 — **`3783d49` 병합 권장.** MySQL 전용 17/17을 기본·확장 반복에서 각각 실제 실행했다. 승인·취소 130회에서 200/200과 모순 상태는 0건이었다. 별도 SQL 정합성, 강제 롤백 2/2, 프론트엔드 63/63과 정상 시연 8/8도 PASS했다. S9 충돌 후 닫기 문제는 기존 main 대조에서도 같아 별도 프론트엔드 보완으로 기록했다.

- **PASS** — 백엔드 수정 브랜치의 병합 기준. 검증 종료 시 두 원격 기준은 작업 시작 시점과 같았다.
- **FAIL** — 위 S9 닫기 경로. 최소 범위로 보완한 뒤 학생이 어느 종료 동작을 선택해도 서버 상태가 표시되는지 재검한다.
- **BLOCKED** — 공유 MySQL 쓰기·업로드 검증은 팀이 발표용 DB, 계정, 허용 작업을 합의할 때까지 대기한다. 이번 작업에서 공유 서버 접속은 **NOT RUN**이다.
- **NOT RUN** — 병합 후 실제 main SHA로의 리허설, 발표망과 실제 iPhone Safari의 GPS·세션 쿠키·키보드·사진 선택. 병합 커밋을 확인한 뒤 승인된 발표 환경에서 시연 8개를 반복한다. [발표 시연 가이드](i10-rehearsal.md) · [iPhone 점검표](i10-iphone.md)
- 5초·30초 자동 조회가 HTTP 유휴 시간을 연장하는 정책은 팀 협의 중이다. 이번에는 30분 만료를 재측정하지 않았다. 대본의 ‘약 2분’과 실제 UI의 ‘약 3분’ 차이도 남아 있다. [이전 1,811초 실측 및 최초 판정](i10-verification.md)

로컬 증거 묶음 `i10-1/index.html`에서 16개 캡처, 개인정보를 뺀 JUnit 집계 XML, 정합성 SQL과 출력값을 열 수 있다. 전용 서버·컨테이너 2개와 임시 백엔드 복사본을 정리한 뒤 검증 포트의 리스너는 0개였고 기존 3306 리스너는 유지됐다.

## S9 후속 보완

**2026-12-05 KST · S9 자동 갱신 PASS.** 기준은 프론트엔드 `8bf4aa304d1d83949aff758ad7b8b8a15c83cb3c`과 I10·I10-1 로컬 변경, 백엔드 수정 커밋 `3783d492b15f04604d972a84f8dc4d727f16efdc`이다. 위의 S9 FAIL은 수정 전 최초 발견 기록이다.

기존에는 `PATCH /api/claims/{id}/cancel`의 409 `CLAIM_NOT_PENDING`을 `not-pending`으로 분류해 모달에 표시했다. 닫기와 Escape는 모달만 닫았고, 목록과 집계는 ‘목록 다시 조회’에서만 다시 읽었다. `MyActivityPage`가 수령 신청 취소 충돌 직후 `GET /api/me/claims`와 `GET /api/me/summary`를 시작하도록 수정했다. 모달을 연 상태, 닫기, Escape 모두 같은 페이지 조회가 완료된다. `MyActivityConfirmDialog`는 충돌과 최신 상태 확인 결과를 안내하며 실패한 조회만 재시도할 수 있다. 기존 `useReadQuery`의 명시적 재조회는 이전 카드를 숨기고 기존 요청을 중단한다. 계정별 페이지 키와 API의 세션 요청 무효화가 로그아웃·계정 전환 뒤의 응답을 폐기한다. 기존 알림과 전달 조회 주기를 유지하고, 카드의 상태·전달 링크는 신청 GET 응답에서 가져온다. [S9 페이지](../src/pages/MyActivityPage.tsx) · [확인 모달](../src/components/MyActivityConfirmDialog.tsx) · [조회 훅](../src/hooks/useReadQuery.ts)

### 실제 Spring Boot·MySQL 검증

별도 Docker MySQL 8.4.11에 기준 스키마를 새로 생성했다. 12개 테이블 모두 InnoDB, 글로벌·세션 모두 `REPEATABLE-READ`였다. Spring Boot 3.5.16과 Vite를 루프백에 연결했고 학생과 관리자는 별도 Chrome 세션을 사용했다. 최초 실행 중 JVM이 메모리 부족으로 종료됐다. 힙과 CPU 사용 상한을 지정해 같은 검증 DB로 재기동한 뒤 아래 시나리오를 완료했다.

| Chrome 너비 | 선행 업무 / 모달 종료 | 자동 갱신 및 독립 SQL |
| --- | --- | --- |
| 1440px | 관리자 주인 확정 / 닫기. 학생의 ‘신청 취소 확인’을 빠르게 두 번 클릭 | 취소 PATCH 1회, 409. 두 GET 자동 조회 이후 `APPROVED`, 취소 버튼 제거, 실제 전달 링크로 이동. DB `APPROVED / AWAITING_PICKUP / WAITING` 유지. |
| 390px | 관리자 주인 확정 / Escape | 두 GET 응답 전 Escape. 응답 도착 후 `APPROVED`, 취소 버튼 제거, 실제 전달 링크 정상. DB 동일. |
| 768px | 관리자 개별 거절 / Escape | `REJECTED`, 취소 버튼 제거, 재신청 제한 안내 유지. 다른 대기 신청이 남은 물품은 `CLAIM_REQUESTED`. |
| 430px | 같은 학생의 다른 탭에서 취소 / 닫기 | `CANCELLED` 이력 유지, 취소 버튼 제거. 마지막 대기 신청이 해제된 물품은 `STORED`. |
| 375px | 주인 수령완료 / 닫기 | `COMPLETED`, 취소 버튼 제거, 실제 전달 완료 이력 링크 유지. DB `COMPLETED / CLAIMED / DONE`. |

다섯 사례 모두 409 `CLAIM_NOT_PENDING`, 취소 PATCH 한 건, 목록·집계 GET 두 종류, 로그인 유지, 실패한 취소 전후 DB 상태 및 알림 수 동일, 가로 넘침 없음이었다. 최신 집계를 카드 수와 독립적으로 응답에서 가져왔다. 모바일 전달 버튼 위치를 스크롤해 고정 메뉴와 겹치지 않을 때 클릭이 전달 페이지로 이동하는 것도 확인했다.

- Chrome에서 두 GET을 각각 한 번씩 503으로 응답하도록 주입했다. 목록 실패 시 이전 신청 카드와 취소 버튼이 사라지고 새 집계는 표시됐다. 집계 실패 시 숫자 영역에 오류를 표시하면서 새 승인 카드는 유지됐다. ‘다시 시도’는 실패한 GET만 실행했다.
- 실제 MySQL이 반환한 과거 `PENDING` 응답을 Chrome에서 지연시켰다가 `APPROVED` 표시 후 전달했다. 이전 응답은 상태를 바꾸지 않았다. 같은 탭에서 이전 계정의 조회를 지연시키고 다른 탭에서 실제 로그아웃·재로그인했을 때도 이전 신청과 모달이 사라진 상태가 유지됐다.
- 정상 복수 신청의 두 취소에서 `CLAIM_REQUESTED → STORED` 전환을 확인했다. 독립 DB에서 분실 신고·습득 신고 수정 API와 S9 삭제를 검증했고 삭제된 습득물 상세는 404였다. S10 수령완료 뒤 상세 GET은 다음 5초 주기에 0건이었다. 전달 상세 간격 5.02초, 미읽음 알림 조회 30.02초를 관측했다. 독립 데모의 1440px·390px S9 취소 미리보기에서는 업무 API 요청 0건이었다.

### 자동화 및 남은 항목

`npm test` **71/71 PASS**. 기존 63개와 실제 React 화면을 렌더링한 DOM 회귀 8개다. 신규 테스트는 자동 조회, 닫기, Escape, 목록 및 집계의 부분 실패, 늦은 응답, 계정 전환, 중복 클릭을 검증했다. 백엔드가 실제로 `PENDING`을 반환하는 경우의 취소 버튼 복구는 DOM 회귀에서 확인했다. jsdom은 개발 의존성으로 추가했다. 409 자체와 모든 화면의 최종 상태는 실제 Chrome·Spring·MySQL로 교차 확인했다. [S9 회귀 테스트](../tests/student-claim-conflict.test.mjs)

`npm run dev`, 린트, 기본·독립 데모·API GPS·API 건물 선택 빌드 및 `git diff --check`를 통과했다. PC·모바일 캡처 12장과 실행 결과는 로컬 `i10-1-s9/index.html`에 보관했다. 함께 변경한 문서는 README, I10 최초 검증 기록, 이 문서다. 기존 백엔드 반복 경합과 발표 시나리오 검증 수치는 위 기록에 있다.

S9 보완은 완료했다. 종료 시 백엔드 원격 main은 `983dcf1`이었고, I10-2의 시작 조건인 v1.10 병합 확인이 남았다. 공유 MySQL·업로드, 발표용 실제 iPhone·캠퍼스 GPS·발표망은 이번 단계에서 실행하지 않았다. 세션 유휴 정책과 도보 안내 ‘약 2분’·화면 ‘약 3분’ 차이는 기존 협의 사항이다.
