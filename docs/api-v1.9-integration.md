# API v1.9–v1.10 프론트엔드 연동 기록

## I10-2 · v1.10 병합본

학생 S1~S10과 관리자 A1~A4에서 사용하는 요청·응답 계약은 v1.10에서도 유지된다. 백엔드 `main`의 병합본 `9cd087b`로 격리 Spring Boot·MySQL에서 발표 시나리오 8/8, 네 종류의 경합 120쌍, 강제 예외 롤백 2/2가 통과했다. 프론트엔드 테스트는 71/71, 백엔드 테스트는 160/160이었다. S9에서 취소가 HTTP 409로 끝나면 목록과 집계를 즉시 다시 읽으며 닫기와 Escape 모두 최신 상태를 유지한다. [병합본 검증](i10-2-final-verification.md) · [S9 수정 전후 비교](i10-1-mysql-concurrency.md#s9-후속-보완)

공유 발표 환경은 **BLOCKED**, 실제 iPhone Safari와 캠퍼스 GPS는 **NOT RUN**이다. 자동 폴링을 세션 활동으로 인정할지와 대본의 도보 시간 표기는 팀 협의 항목이다. 현재 UI는 명세대로 125초·129초를 모두 약 3분으로 표시한다. [발표 실행 가이드](i10-rehearsal.md) · [실기기 점검 절차](i10-iphone.md)

## 최초 I10 통합 검증 · v1.9

프론트엔드 `8bf4aa3`과 백엔드 `983dcf1`에서 v1.9 명세 45개 경로를 컨트롤러와 대조했다. 화면에서 호출하는 업무 API는 41개다. 보행 그래프 운영 3개와 시연 초기화 1개는 별도로 관리한다. 아래 I1~I9 기록의 ‘미검증’, ‘후속’과 테스트 수는 해당 단계 시점의 결과다. [현재 계약 대조표](i10-api.md)

Chrome 네 역할의 정상 시연 8개는 H2와 폐기용 MySQL에서 각각 통과했다. **당시 발표 승인을 보류한 사유는 MySQL에서의 승인·취소 경합이었다.** 동일 신청에 두 작업이 모두 성공해 CANCELLED 신청에 WAITING 전달이 남았다. 별도 강제 실패 실험에서는 승인과 수령완료의 변경 및 성공 알림이 함께 롤백됐다. [I10 종합 판정](i10-verification.md) · [DB·세션 검증](i10-database.md)

기본 30분 설정의 격리 서버에서 실제 1,811초 뒤 무요청 세션은 401 `SESSION_EXPIRED`, 30초 알림 GET 또는 5초 전달 상세 GET을 계속한 세션은 각각 200이었다. 한쪽만 준비한 전달은 기한 뒤 준비 상태가 만료됐고 재등록할 수 있었다. 사용자 조작 기준 유휴 만료와 최대 세션 시간은 팀 협의 사항이다.

공유 서버 점검에서 `ERR_NGROK_3200`을 받았다. 발표용 DB·업로드 경로와 실제 iPhone·캠퍼스 GPS는 담당자가 승인된 환경에서 실행할 항목이다. [발표 가이드](i10-rehearsal.md) · [iPhone 점검표](i10-iphone.md)

## I9 학생 알림

I9 시작 시 프론트엔드 `main`은 `99a969e89d3aafaa32fc54f73e91caf57ac730cf`, 백엔드 `main`은 `983dcf1b57bd926a02a38f293afdb8efffde1613`이었다. 두 원격 참조를 대조했다. [API v1.9 알림 명세](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md#알림-종-아이콘)

| 실제 API | 동작 |
| --- | --- |
| GET `/api/me/notifications` | 최근 30건의 서버 순서를 유지한다. 등록 시각과 ID 모두 내림차순이다. 읽은 알림도 표시한다. |
| GET `/api/me/notifications/unread-count` | 학생의 전체 미확인 건수를 표시한다. 100건부터 종에는 99+, 패널과 접근성 이름에는 실제 개수를 표시한다. |
| PATCH `/api/me/notifications/{id}/read` | 서버가 반환한 항목으로 읽음 상태를 즉시 갱신한 뒤 전체 건수와 열려 있는 목록을 다시 읽는다. 이미 읽은 항목은 바로 이동한다. 요청이 실패하면 관련 화면으로 직접 이동할 수 있다. |
| PATCH `/api/me/notifications/read-all` | 서버의 변경 건수를 표시하고 목록과 전체 건수를 다시 읽는다. 처리 직후 도착한 알림은 서버 응답에 따라 읽지 않음으로 표시한다. |

학생 공통 헤더의 종은 PC에서 드롭다운, 모바일에서 배경 스크롤을 막는 모달을 연다. 전체 화면은 `/account?tab=notifications`에 있다. 본문에 서버의 메시지를 텍스트로 표시한다. 알 수 없는 유형은 일반 알림으로 표시하고 지원하지 않는 대상은 링크를 만들지 않는다. `HANDOVER`는 실제 전달 ID, `CLAIM`과 `FOUND_ITEM`은 마이페이지의 신청·습득 신고 항목으로 이동한다. 대상 ID는 URL에 보존하며 해당 항목을 강조한다. 실제 시간 응답은 ISO 8601의 `+09:00` 오프셋을 포함했다. 기존 변환기는 오프셋을 보존하고 오프셋이 없는 서버 시각은 한국 시각으로 처리한다.

학생 세션마다 조회 상태를 하나씩 운영한다. 로그인·복원·화면 진입·포커스 복귀에 즉시 확인하고, 활성 탭에서는 이전 읽지 않은 수 조회가 끝난 뒤 30초 후 다시 확인한다. 알림 화면과 패널이 닫힌 동안에는 전체 목록을 주기적으로 요청하지 않는다. 숨겨지면 조회와 타이머를 정리한다. 읽음 요청을 시작할 때 이전 GET을 취소하고, 응답이 유실되면 GET으로 실제 결과를 확인한다. 조회가 실패하면 마지막 정상값을 유지한다. 알림 상태와 메시지는 학생별 메모리에만 두며, 로그아웃·계정 전환·세션 만료 시 정리한다.

정상적인 알림 개수 조회마다 I8 활성 전달 목록을 갱신한다. 읽지 않은 개수가 같아도 신규 전달을 발견하며, 기존 활성 전달의 5초 상세 조회는 자체 주기를 유지한다. 홈 진행 집계와 마이페이지 현재 탭은 서버에서 다시 읽는다. 새 응답을 기다리는 동안 이전 목록과 집계를 유지한다. 신고 폼 입력은 알림 갱신의 영향을 받지 않는다.

### I9 검증 결과

| 환경 | 확인 결과 |
| --- | --- |
| 격리 Spring Boot·H2, 별도 학생 세션 3개와 관리자 | 복수 신청에서 습득자에게 `CLAIM_RECEIVED` 두 건, 승인 때 주인에게 `CLAIM_APPROVED`, 다른 신청자에게 `CLAIM_REJECTED`, 습득자에게 `HANDOVER_STARTED`가 생성됐다. 개별 거절은 대상 학생에게만 전달됐고 비공개 사유는 학생 응답에 없었다. 양측 준비 시 `HANDOVER_READY`와 학군단 추천의 `HANDOVER_PLACE_SET`, 수령 후 습득자에게 `HANDOVER_DONE`을 확인했다. |
| 서버 집계와 상태 | 최근 30건과 읽지 않은 35건을 동시에 확인했다. 전체 읽음 응답은 `updatedCount: 35`, 다시 조회한 읽지 않은 수는 0이었다. 읽은 상태가 새로고침 후에도 유지됐다. 읽음 재호출 200, 비로그인 401, 관리자·다른 학생의 알림 403, 없는 알림 404를 확인했다. |
| 전달 발견·트랜잭션 | 이전 알림 한 건을 읽는 동안 새 알림 한 건을 생성해 개수가 그대로일 때도 실제 30초 조회로 전달을 발견했다. 홈과 마이페이지를 유지한 채 실제 상태가 바뀌었다. 동시 준비에서 상대별 준비·장소 확정 알림은 각각 한 건이었다. 중복 신청·재승인·중복 준비·중복 완료에서 추가 성공 알림은 발생하지 않았다. 서버 코드의 알림 저장은 업무 트랜잭션의 `MANDATORY` 전파를 사용한다. 강제로 예외를 주입한 DB 롤백은 이번에 시험하지 않았다. |
| 장애를 주입한 Chrome과 실제 H2 | 최초 503과 정상 조회 후 503, 30초 자동 복구, 개별 읽음 실패 후 업무 화면 이동을 확인했다. 실제 모두 읽음의 응답만 유실시키고 새 서버 알림을 생성하자 개수와 목록이 새 알림을 표시했다. PATCH는 한 번이었다. 다른 탭 로그아웃, 동일 계정 재로그인, 모의 세션 만료와 관리자 차단을 확인했다. |
| 자동화·브라우저 | 프론트엔드 **62/62** 통과(기존 61건과 개별 읽음 경합 회귀 검사 1건). 백엔드 `NotificationApiTest` **6/6**, `HandoverApiTest` 16/16, `AdminClaimApiTest` 10/10. Chrome 1440·768·430·390·375px에서 목록 스크롤, 긴 메시지의 줄바꿈, 배경 스크롤, 포커스 복원과 가로 넘침을 확인했다. 실제 로그인 후 목적지 복귀, S3·S5 등록에서 이어지는 S4→S7→S8→S9, A1~A4와 S10을 재검증했다. 운영용 독립 데모와 API GPS·API 건물 모드에서 개발 전용 관리자·전달 데모 경로가 차단됐다. 개발용 독립 데모 S1~S10·A1~A4에서는 업무 API·업로드 요청이 0건이었다. 빌드, 린트, 개발 서버, Git 공백 검사도 통과했다. |
| 별도 1분 세션 H2 | 독립 세션 세 개를 비교했다. 요청 없이 65초가 지난 세션은 401 `SESSION_EXPIRED`였다. 30초와 60초에 알림 개수를 조회한 세션과 5초마다 실제 전달 상세를 조회한 세션은 모두 65초에도 200이었다. 백엔드 인증 인터셉터는 두 경로에서 `request.getSession(false)`로 기존 HTTP 세션을 읽는다. 서버가 인식하는 요청 기준 유휴 시간은 두 조회 모두로 연장된다. |
| 공유 서버 | 알림 개수 GET이 터널에서 404 `ERR_NGROK_3200`을 반환했다. 업무 변경과 읽음 처리는 격리 서버에서 실행했다. |

기준 백엔드를 별도 H2와 임시 업로드 경로로 실행한 뒤, Vite의 개발 프록시를 그 서버로 지정하면 재현할 수 있다. 세 학생과 관리자는 독립 브라우저 세션을 사용한다. 습득자가 물품을 등록하고 다른 두 학생이 수령을 신청한다. 한 명을 승인한 뒤 양측의 화면을 그대로 두고 다음 정상 조회를 기다린다. 시연 건물은 인문사회관과 연암도서관을 선택하고 주인 세션에서 수령을 확인한다.

### I9 최종 검토

- 이전 35건 캡처는 전체 알림 페이지에서 촬영했다. 해당 페이지에서는 이미 같은 목적지에 있으므로 헤더 패널의 ‘전체 알림 보기’를 의도적으로 생략한다. 일반 화면에서는 다섯 너비 모두에서 긴 30건 목록의 내부 스크롤 끝까지 이동한 뒤에도 하단 링크를 누를 수 있었다. PC 계정명과 모바일 계정 버튼도 정상 표시됐다. 캡처의 단색 영역은 개인정보 마스킹이다.
- 개별 읽음 응답으로 해당 항목을 먼저 갱신한 뒤, 열려 있는 목록과 서버 전체 건수를 다시 조회하도록 보완했다. 읽음 처리 중 새 알림이 도착해 건수가 유지돼도 목록에는 즉시 반영된다. null 링크 표시는 격리 서버 응답에 해당 필드를 주입해 검증했다. 읽음 요청 자체는 격리 서버에서 처리했다.
- 공유 MySQL 동시성·강제 롤백, 실제 스마트폰 GPS·세션·키보드·사진 선택, 실제 30분 유휴 만료는 I10 검증 대상이다. HTTP 요청 기준 유휴 만료와 사용자 조작 기준 유휴 만료, 자동 폴링의 세션 유지 여부, 필요 시 최대 세션 유지 시간은 백엔드 팀과 협의한다. I8 시연 대본의 도보 시간은 서버의 129초·125초를 올림한 화면 표시인 약 3분에 맞출 필요가 있다.

### I9 변경 파일

| 영역 | 파일 |
| --- | --- |
| 앱·라우트·화면 | `src/app/App.tsx`, `src/app/myActivityRoutes.ts`, `src/pages/SessionPage.tsx`, `src/pages/NotificationsPage.tsx`, `src/pages/HomePage.tsx`, `src/pages/MyActivityPage.tsx` |
| 컴포넌트·스타일 | `src/components/Header.tsx`, `src/components/NotificationBell.tsx`, `src/components/NotificationList.tsx`, `src/components/MyActivityLists.tsx`, `src/components/StudentHandoverLayout.tsx`, `src/styles/notifications.css` |
| 상태·변환·테스트 | `src/hooks/useNotifications.ts`, `src/hooks/useReadQuery.ts`, `src/services/notificationSession.ts`, `src/services/handoverSession.ts`, `src/utils/activityApiAdapters.ts`, `tests/notification-session.test.mjs` |
| 문서 | `README.md`, `docs/api-v1.9-integration.md` |

## I8 학생 전달 진행과 보행 그래프

프론트엔드 기준은 `6a336fbc6c7bc1cebac31bf3a92fb6a52fd8f18f`, 백엔드 기준은 `983dcf1b57bd926a02a38f293afdb8efffde1613`이다. 시작 시 두 원격 `main`과 프론트엔드의 깨끗한 작업 트리를 확인했다. 다음 결과는 API v1.9의 당사자 권한, 실제 Controller·Service·DTO, 보행 그래프 데이터와 대조했다. [API 명세](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md) · [전달 서비스](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/handover/HandoverService.java) · [보행 그래프 ERD](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/docs/ERD.md)

| 요청 | 화면 동작 |
| --- | --- |
| GET `/api/me/handovers` | 로그인·세션 복원 후 당사자의 진행 중인 전달을 서버 순서대로 표시한다. 같은 전달 ID나 물품은 한 번 표시한다. |
| GET `/api/handovers/{id}` | 공통 패널과 상세 주소 `/handover/{id}`가 동일한 상태를 읽는다. 역할은 응답의 `myRole`, 사진은 서버의 `imageUrl`을 사용한다. 완료 이력은 당사자가 상세에서 다시 읽을 수 있다. |
| POST `/api/handovers/{id}/ready` | GPS에서는 동의 후 위도·경도를 한 번 전송한다. 서버 시연에서는 선택한 숫자형 `buildingId`만 전송한다. 성공 시 응답 전체로 갱신한다. |
| POST `/api/handovers/{id}/reset` | WAITING은 내 준비 해제, PLACE_SET은 양측 준비와 장소 초기화다. 확인창을 연 뒤 화면의 상태가 바뀌면 기존 의도로 처리할 수 없다. |
| POST `/api/handovers/{id}/receive` | 확정된 주인이 실제 수령을 확인하면 한 번 요청한다. WAITING에서도 가능하다. DONE에서 완료 일시와 장소 기록을 보여 준다. |
| GET `/api/buildings` | 서버 시연용 선택기를 열면 기존 건물 API에서 `demoSelectable=true`인 항목만 사용한다. 조회 오류는 같은 위치에서 재시도할 수 있다. |

### 패널, 폴링 및 위치

- 학생 공통 레이아웃의 접힌 카드에 물품명·역할·상대 준비 상태와 확정된 건물이 표시된다. 홈·검색·상세·신고·마이페이지에서 펼칠 수 있다. 홈과 마이페이지의 진행 링크는 한 건이면 실제 상세, 여러 건이면 같은 페이지의 전달 목록으로 이동한다. 신고·신청 개별 카드와 완료 이력은 각 전달 ID로 이동한다.
- 학생별 메모리 상태에서 전달 ID마다 하나의 요청을 관리한다. 처음에 즉시 상세를 조회하고, 이전 요청이 끝난 뒤 5초 후 다음 상세를 조회한다. 접혀 있어도 조회한다. 숨겨진 탭은 타이머와 진행 중인 조회를 정리하고 복귀 시 목록·상세를 다시 읽는다. 완료, 로그아웃, 세션 만료 또는 접근권한 상실 시 해당 조회를 중단한다.
- 신규 승인은 로그인, 페이지 진입, 포커스·가시성 복귀, 수동 새로고침 시 발견한다. 처음 조회한 목록이 비어 있으면 상세 타이머를 만들지 않는다. 이미 추적하던 전달이 목록에서 빠지면 상세를 다시 읽어 완료 또는 권한 상실을 확인한다. 같은 화면에 계속 머무르면 새 전달 발견이 늦어질 수 있다. I9 알림에서 같은 목록 갱신을 호출할 수 있다. 비활성 탭·느린 네트워크에서는 5초보다 늦어질 수 있다.
- 일시적인 오류는 마지막 스냅샷을 유지하고, 갱신될 때까지 변경 버튼을 잠근다. 첫 조회부터 실패하면 오류와 재시도를 표시한다. 충돌과 POST 응답 유실은 GET으로 재확인한다. 작업 중 이전 GET은 취소하며 늦은 응답은 무시한다. 403·404에서는 이전 상세를 제거한다. 완료를 관찰하면 현재 화면의 관련 목록·집계를 다시 읽는다.
- 서버의 `serverNow`에 브라우저의 단조 증가 시계 경과 시간을 더해 카운트다운한다. 두 사람의 ready 플래그와 각 만료 시각을 함께 확인하며 만료 경계에서 서버에 재조회한다. PLACE_SET 후 준비 시간이 지나도 장소는 서버 기록을 따른다. 장소 없이 수령한 DONE의 타임라인에는 이동·장소 단계에 ‘기록 없음’이 표시된다.
- `VITE_DATA_MODE=api`에서 위치 방식의 기본값은 `VITE_HANDOVER_LOCATION_MODE=gps`다. HTTPS 또는 localhost에서 위치 확인 버튼을 누른 뒤 한 번 요청하며, 권한 거부·10초 시간 초과·위치 미지원·잘못된 좌표를 구분한다. 화면 이탈이나 로그아웃 뒤 늦은 결과는 폐기한다. 좌표는 URL·로그·브라우저 저장소에 기록하지 않는다. S10은 상대방의 좌표·이름·연락처를 표시하지 않는다.
- `building`은 `app.demo-mode=true`인 서버에 실제 건물 ID를 제출하는 시연 방식이다. 나머지 DB 처리와 권한은 GPS 방식과 같다. 개발 서버에서 `VITE_DATA_MODE=demo`로 연 `/handover/demo`만 샘플 건물과 가상 역할 전환을 사용한다. 로컬·원격 프록시 설정 예시는 [README](../README.md#개발용-백엔드-연결)에 있다.

### 실측 및 재현

| 검증 환경 | 확인한 결과 |
| --- | --- |
| 격리 Spring Boot·H2, 실제 그래프 | 제공된 CSV에서 노드 30개·간선 35개·WALK_TIME 450행을 초기화했다. 습득자가 인문사회관, 주인이 연암도서관을 선택하자 양쪽에 **학군단(ROTC)**이 표시됐다. 서버는 주인에게 내 시간 125초·상대 시간 129초를, 습득자에게 그 반대를 보냈다. 두 값 모두 분 단위 올림으로 **약 3분**이다. 서버가 두 사람 중 더 오래 걸리는 시간을 최소화하고, 동점이면 시간 합과 건물 ID 순으로 정한다. [시연 대본](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/docs/DEMO_SCENARIO.md) |
| 독립된 실제 학생 세션 2개와 관리자 | 두 신청 중 한 명을 확정한 뒤 두 당사자는 같은 WAITING 전달을 조회했고 거절된 학생은 403이었다. 접힌 패널에서도 상대의 준비를 확인했다. WAITING에서 본인만 해제, PLACE_SET에서 양측·건물 초기화, 재추천을 확인했다. 로그인한 주인의 receive 후 양쪽 DONE과 폴링 중단, 완료 시각, S9 신청 COMPLETED·습득물 CLAIMED·대기 신청 0건, 양측 진행 집계 감소를 확인했다. |
| 같은 서버의 후속 화면 | A1 수령대기 1건 감소·수령완료 1건 증가, A2 CLAIMED, A3 COMPLETED, A4 DONE 및 장소·완료 일시, 습득자용 HANDOVER_DONE 알림 생성을 확인했다. 학생 검색과 자동 매칭에서 완료 물품이 제외됐다. 별도 전달은 WAITING에서 직접 완료하고 두 당사자의 이력과 장소 기록 없는 타임라인을 확인했다. |
| 격리 서버 동시 요청 | 양측 ready는 각각 200으로 순차 처리돼 WAITING·PLACE_SET 응답이 나왔고 장소 확정 알림은 당사자별 한 건이었다. 같은 학생의 중복 ready는 409이며 기한이 연장되지 않았다. ready·reset 경합 및 reset·receive 경합은 각각 200 두 건으로 순서대로 적용됐고, 최종 상태는 각각 WAITING·DONE이었다. 중복 receive는 200·409, DONE 이후 ready·reset도 409였다. |
| 백엔드 기존 테스트 | H2에서 HandoverApiTest 16건, PathGraphApiTest 10건, StraightLinePlaceRecommenderTest 7건, WalkingModelTest 7건, DemoScenarioTest 3건으로 총 **43/43** 통과. 테스트 시계를 31분 진행한 WAITING에서 준비 해제·좌표 정리·재요청, 45분 진행한 PLACE_SET의 장소 유지가 검증됐다. 그래프가 없는 테스트 데이터로 실제 STRAIGHT_LINE 응답과 빈 도보 시간도 확인했다. 실제 30분 대기 측정은 별도다. |
| Chrome의 위치 모의·통신 장애 주입 | 위치 동의 전에 호출 0건, 동의 후 1건을 실제 격리 서버로 전송했다. 권한 거부·시간 초과·위치 미지원·비보안 컨텍스트·비정상 좌표·다른 탭 로그아웃 후 도착한 좌표에서 ready POST는 0건이었다. 브라우저 시계를 2040년으로 설정해도 실제 30분 기한이 정상 표시됐다. 첫 조회/건물 목록 실패와 재시도, 정상 조회 후 503과 자동 복구, 실제 ready 처리 후 응답 유실과 GET 복원, 모의 세션 만료와 폴링 중단을 확인했다. 만료·직선거리·장소 미확정 화면은 응답을 제어해 확인했다. |
| 공유 서버 | 구현 당시 비로그인 GET 건물 목록은 200(17개 중 15개 선택 가능), 내 전달 목록은 401 LOGIN_REQUIRED였다. 최종 검토에서는 두 GET 모두 ngrok 터널에서 404를 반환했고 건물 요청에서 `ERR_NGROK_3200`을 확인했다. 이번 실행의 공유 백엔드 응답과 DB 상태는 미검증이며, 상태 변경은 모두 격리 서버에서 실행했다. |
| 프론트엔드와 회귀 | **52/52** 통과(기존 49건, 목록·상세 응답 순서 2건, 응답 유실 후 복구 안내 1건). 전달별 중복 조회·변경 차단, StrictMode 정리, 늦은 응답, DONE 정지, 권한 상실, 서버 시각·역할·도보 시간 등을 검사한다. 375·390·430·768·1440px에서 긴 건물명, 마지막 버튼, 고정 하단 메뉴, 모달·키보드 포커스를 점검했다. 1440·390px 독립 데모 S1~S10·A1~A4 주요 경로에서 업무 API·업로드 요청과 런타임 오류는 0건이었다. 격리 서버에서는 실제 로그인·세션 복원, S5 사진 등록, S3→S4→S7→S8→S9, 관리자 승인 후 S10 진입을 브라우저로 확인했다. |

`npm run dev`, `npm run lint`, `npm run build`, `git diff --check`를 확인했다. 독립 데모, API GPS, API 건물 시연 설정으로 모두 빌드했다. 운영 빌드를 브라우저에서 열어 개발용 S10 및 관리자 데모 경로 접근 제한과 API 모드 당사자의 실제 수령 이력 조회를 확인했다. 브라우저의 페이지 복귀 이벤트를 재현해 세션 재확인과 전달 상세 재조회를 확인했다. 위치 서비스가 10초간 아무 응답도 주지 않는 경우에도 안내를 표시하고 ready 전송을 중단했다.

재현하려면 기준 백엔드를 전용 H2 및 임시 업로드 디렉터리로 실행한다. `bootRun`의 런타임 클래스패스에 H2 드라이버를 포함하고, MySQL 호환 모드·`create-drop`·`app.data-dir=./data`·시연 모드를 사용한다. 두 학생과 관리자를 다른 브라우저 프로필로 로그인하고 새 물품에 신청·승인한 뒤, 각 학생의 S10에서 위의 두 건물을 선택한다. 도보 초는 두 세션의 전달 응답에서 확인하고 최종 수령은 주인 세션에서 실행한다.

### I8 최종 검토

- 활성 목록에서 먼저 빠진 전달은 화면에서 제거하고 마지막 상세 GET을 별도로 확인한다. 그 GET이 일시적으로 실패해도 복구 후 완료 이력 링크가 표시된다. 반대로 최초 상세 GET이 실패한 뒤 정상 목록이 도착하면 목록의 당사자 스냅샷을 표시하고, 상세가 복구될 때까지 변경 버튼을 잠근다.
- 여러 전달 건이 있는 경우 완료 안내에 물품명과 해당 건의 이력 링크를 함께 표시한다. POST 응답 유실 후 상세 GET이 성공하면 오류를 해제하고 일반 상태 안내를 표시한다. 진행 중 전달의 다음 정상 조회에서 이 안내도 닫힌다.
- S3·S5 등록 후 같은 문서 안에서 결과 화면으로 이동할 때 펼친 공통 패널과 선택한 건물을 유지한다. 화면 전환 시 대기 중인 GPS 요청은 취소한다. 두 학생이 모두 준비됐지만 추천 장소가 없는 WAITING에서는 준비를 해제한 뒤 현재 위치를 다시 등록하는 방법을 안내한다.
- 서버 시연을 끈 별도의 H2 인스턴스에서 건물 ID로 보낸 ready는 400 `LOCATION_REQUIRED`였다. 학생 화면에 오류가 표시되고 준비 상태는 대기로 유지됐다. GPS 전송은 브라우저 모의 좌표로 검증했다. H2 직선거리 테스트는 백엔드의 Java 대체 계산을 실행한다. MySQL의 공간 함수 및 행 잠금은 전용 환경에서 확인해야 한다.
- A4 상세를 관리자 세션으로 열어 주인 확정 영역의 두 역할과 이름이 화면에 렌더링되는 것을 확인했다. 기존 캡처의 단색 영역은 개인정보 마스킹이다. 격리용 물품명에는 별도 테스트 이름을 붙였고, S10 사진의 경로 및 내려받은 바이트는 업로드한 샘플 JPEG와 일치했다.

### 후속 협의

시연 대본의 ‘약 2분’은 현재 그래프의 초 단위 값 및 API의 올림 표시와 차이가 있어 발표 문구를 ‘약 3분’으로 맞출 필요가 있다. 권한·행 잠금의 공유 MySQL 검증은 전용 데이터 합의 후 진행한다. 상태가 확인창을 연 뒤 서버에서 먼저 바뀔 수 있으므로, 조건부 reset이 필요하면 백엔드와 버전 검증을 협의한다. 실제 iPhone의 HTTPS 위치 권한·캠퍼스 실측 GPS와 발표망 쿠키는 I10에 남아 있다. 다음 구현 단계는 I9 알림 조회·읽음 처리다.

### I8 변경 파일

| 영역 | 경로 |
| --- | --- |
| 설정·문서 | `.env.example`, `README.md`, `docs/api-v1.9-integration.md`, `src/types/vite-env.d.ts` |
| 앱·공통 레이아웃 | `src/app/App.tsx`, `src/components/ActiveHandoverShortcut.tsx`를 대체한 `src/components/StudentHandoverLayout.tsx`, `src/pages/SessionPage.tsx` |
| S10 화면·스타일 | `src/pages/HandoverPage.tsx`, `src/pages/HandoverDemoPage.tsx`, `src/components/HandoverPanel.tsx`, `src/components/HandoverConfirmDialog.tsx`, `src/styles/handover.css`, `src/data/demoHandovers.ts` |
| 상태·서비스·타입 | `src/hooks/useHandover.ts`, `src/hooks/useReadQuery.ts`, `src/services/config.ts`, `src/services/handovers.ts`, `src/services/handoverSession.ts`, `src/services/handoverLocation.ts`, `src/types/handover.ts`, `src/utils/activityApiAdapters.ts`, `src/utils/handover.ts`, `src/utils/handoverMessages.ts` |
| 학생 화면 연계 | `src/pages/HomePage.tsx`, `src/pages/MyActivityPage.tsx`, `src/components/MyActivityLists.tsx`, `src/pages/FoundItemDetailPage.tsx`, `src/pages/FoundItemsPage.tsx`, `src/pages/MatchResultsPage.tsx`, `src/pages/GuidePage.tsx` |
| 자동화 테스트 | `tests/handover-workflow.test.mjs` |

## I7 · 관리자 업무(A1~A4)

프론트엔드 기준 커밋은 `f480594d165b9093f9d823268775dc677dd8fcaa`, 백엔드 기준 커밋은 `983dcf1b57bd926a02a38f293afdb8efffde1613`이다. 두 저장소의 원격 main과 백엔드 Controller·DTO·Service, 시연 대본을 대조했다. [API 명세 v1.9](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md) · [승인·거절 트랜잭션](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/admin/AdminClaimService.java)

| 화면 | 연결한 요청 | 화면에서 사용하는 서버 값 |
| --- | --- | --- |
| A1 대시보드 | GET `/api/admin/summary` | 네 상태의 counts와 total. 상태 카드는 A2 필터로 이동한다. |
| A2 습득물 | GET `/api/admin/found-items`, GET `/api/admin/found-items/{id}` | 상태·0부터 시작하는 페이지·20건씩 조회. totalCount, createdAt, 전체 신청 이력 수, 상세 설명과 습득자. 필터 건수는 A1에서 읽는다. |
| A3 신청 비교 | GET `/api/admin/claims`, GET `/api/admin/found-items/{id}/claims` | 기본 대기 목록과 특정 물품의 전체 이력. 전체 증빙, 연결 신고와 처리 시각은 관리자 화면에서 확인한다. |
| A3 심사 | POST `/api/admin/claims/{id}/approve`, POST `/api/admin/claims/{id}/reject` | 확정·자동 거절 ID, 습득물 상태, 종료된 신고 ID와 생성된 전달 ID. 거절 사유는 선택 입력이며 UTF-16 기준 최대 255자다. |
| A4 전달 | GET `/api/admin/handovers`, GET `/api/admin/handovers/{id}` | 기본 ONGOING, 개별 상태, 전체와 승인일 양끝 포함 필터. summary는 기간 기준, placeSet은 ongoing에 포함된다. A2에서 물품 ID로 목록을 대조하고 실제 전달 ID로 상세를 연다. |

A3는 확정·거절 POST를 한 번 보내고, 현재 물품 이력·대기 목록·집계를 다시 읽는다. 승인 응답을 받은 뒤 조회에 실패하면 완료 안내가 유지된다. 409와 전송 결과 불명 시 최신 상태를 조회하며 재시도 버튼은 GET에만 연결된다. 신청자의 전화번호는 화면 모델에 담지 않는다. 거절 사유는 학생 API가 제공할 때까지 관리자 입력에만 사용한다.

A4의 물품 요약은 ID·이름·사진·상태만 제공한다. 카테고리·습득일·습득 장소는 생략한다. 양측 이름과 준비 만료 시각을 사용하고 건물·확정 시각이 없는 DONE은 장소 기록 없이 수령한 것으로 표시한다. 좌표나 도보 시간은 A4 응답에 없다. I2의 세션 복원·요청 취소를 공유하며 개발용 관리자 데모는 명시적인 `/admin/demo` 경로에서만 제공한다.

### I7 검증 결과

| 환경 | 관찰한 결과 |
| --- | --- |
| 격리 Spring Boot·H2 | 초기 STORED 12, CLAIM_REQUESTED 1, AWAITING_PICKUP 0, CLAIMED 1, 전체 14. A2 필터 건수가 A1과 일치했다. 22건에서 20+2 페이지 간 ID 중복이 없었고 소프트 삭제한 물품은 집계에서 제외되며 상세는 404였다. |
| 격리 서버와 Chrome | 학생 A가 S4 → S7 → S8로 신청하고 B가 같은 물품에 신청했다. 관리자가 A를 확정하자 A는 APPROVED, B는 REJECTED, 물품은 AWAITING_PICKUP, 전달은 WAITING이었다. A의 신고만 CLOSED가 되었고 B의 신고는 OPEN이었다. S9에서 A와 습득자의 전달 ID가 일치했고 B의 카드에는 링크가 없었다. 별도 신청을 순차 거절했을 때 물품 상태는 CLAIM_REQUESTED → STORED였고 거절 이력과 재신청 제한을 확인했다. |
| 격리 서버 경합 | 두 관리자 세션의 동시 승인 결과는 200 한 번, 409 OWNER_ALREADY_CONFIRMED 한 번, 전달 한 건이었다. 이미 열려 있던 모달에서 처리하면 409 안내 후 최신 이력이 표시됐다. 확정과 학생 취소의 경합도 한 건만 성공했다. 확정 직후 새 신청은 409, 처리된 신청 재거절은 CLAIM_NOT_PENDING이었다. 빠른 두 번 클릭은 POST 한 번이었다. 기존 CANCELLED·REJECTED 이력 유지와 연결 신고 없는 승인도 확인했다. |
| 격리 서버 전달·권한 | WAITING·PLACE_SET·DONE 상세, 장소 확정 없이 수령한 DONE, 확정일 양끝 포함, 전달 상세 404를 확인했다. 실제 PLACE_SET의 화면 시계만 31분 진행시켜 준비 표시가 만료된 뒤에도 추천 건물이 유지됨을 확인했다. 비로그인 관리자 API는 401, 학생의 관리자 API와 관리자의 학생 API는 403이었다. 다른 탭에서 로그아웃·학생 로그인 후 늦게 도착한 응답도 관리자 증빙을 다시 표시하지 않았다. |
| 공유 서버 | 비로그인 GET `/api/categories` 200, GET `/api/admin/summary` 401. 승인·거절 및 데이터 준비는 격리 서버에서 수행했다. |
| 모의 응답·장애 주입 | A1 조회 실패·재시도·전체 0건·세션 만료를 구분했다. 격리 서버의 승인 후 목록만 503으로 끊어 성공 안내 유지와 GET 재시도를 확인했다. 서버가 승인하고 응답만 유실시킨 경우에는 결과 확인 안내 후 실제 승인 이력을 복원했고 POST 재전송은 없었다. |
| 자동화·반응형 | 프론트엔드 37건(기존 28건, I7 9건)과 격리 백엔드의 `AdminClaimApiTest` 10건이 통과했다. 프론트엔드에는 당사자별 준비 만료 시각과 누락 값을 독립적으로 보존하는 회귀 검사가 포함된다. Chrome 375·390·430·768·1440px에서 목록·증빙과 가로 넘침을 검증했다. 1440·390px 독립 데모 S1~S10·A1~A4 주요 경로의 업무 API·업로드 요청과 페이지 오류는 0건이었다. |

### 사진·증빙·전달 기한 최종 확인 (2026-12-03)

- 이전 검증에서 사용한 PNG와 같은 68바이트를 격리 서버에 다시 등록했다. 서버가 반환한 사진 경로에서 HTTP 200과 `image/png`를 받았고 원본과 바이트가 일치했다. Chrome 디코딩 결과는 불투명한 흰색 픽셀 한 개였다.
- S5 사진 선택과 등록 폼으로 식별 표시가 있는 320×320 JPEG를 올렸다. 등록은 HTTP 201, 사진 조회는 HTTP 200과 `image/jpeg`였으며 16,543바이트 전체가 원본과 일치했다. A2 목록·상세, A3 신청 묶음, A4 목록·상세, S9 습득자·승인 학생·거절 학생 화면에서 동일한 서버 사진 경로와 실제 렌더링을 확인했다. A4에서 사진 요청에 404를 주입했을 때는 사진 없음 표시가 나타났다.
- A3에서 긴 문자열과 줄바꿈을 섞은 UTF-16 기준 1,000자 증빙과 짧은 증빙을 비교했다. 같은 화면과 데이터에서 1440px 기준 두 카드의 높이는 수정 전 868·868px, 수정 후 868·292px였다. 전체 증빙이 입력과 일치했고 다섯 화면 폭에서 가로 넘침 없이 심사 버튼을 사용할 수 있었다.
- A4 상세에 습득자와 주인의 이동 가능 기한을 각각 표시했다. 격리 서버가 반환한 양측 시간과 추천 건물을 대조했다. S9에서 습득자의 대기 신청은 0건, A2의 전체 신청 이력은 2건이었으며, 습득자와 승인된 학생의 전달 링크는 같은 ID를 사용했다.
- 동시 승인에서 200·409가 한 번씩 발생했고 한 명만 확정됐다. 관리자 승인과 학생 취소를 동시에 요청한 재검증에서는 승인 200, 취소 409였고, 취소가 이미 끝난 신청의 승인은 `CLAIM_NOT_PENDING`이었다. 승인·거절 각각 연속 클릭 시 POST는 한 번이었다. 목록의 503 및 승인 응답 유실은 브라우저에서 주입하고 데이터의 실제 처리 결과는 격리 서버에서 다시 읽었다.
- API 모드 운영 빌드를 로컬에서 열어 관리자 세션 응답을 제공한 상태에서도 개발용 관리자 데모의 네 주소 모두 페이지 없음으로 처리되는 것을 확인했다.

재현할 때는 지정 커밋의 Spring Boot를 전용 H2 및 업로드 디렉터리로 실행하고 로컬 개발 프록시를 해당 포트에 연결한다. 습득자·두 학생·관리자는 별도 브라우저 세션을 사용한다. 새 물품에 두 학생이 각각 신청하고 한 명을 승인한 뒤 A3 물품별 이력, A4 상세, 세 학생의 S9를 새로 읽는다. 경합은 별도의 신규 물품으로 검증한다. 공유 MySQL의 행 잠금과 운영 업로드 경로는 팀과 테스트 데이터를 합의한 뒤 검증할 항목이다. I8은 학생 전달, I9는 알림, I10은 발표용 실기기의 세션·키보드·사진 및 최종 통합 검증이다.

## I6 · 수령 신청(S8)과 마이페이지(S9)

프론트엔드 기준은 `f0fe83c67fd164a200ffdd00a4016522e887818f`, 백엔드 기준은 `983dcf1b57bd926a02a38f293afdb8efffde1613`이다. [API v1.9](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md) · [신청 처리](https://github.com/benerd03/HS-Lost-Find-Back/tree/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/claim) · [마이페이지 DTO](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/mypage/MyPageService.java)

| 요청 | 화면 동작 |
| --- | --- |
| POST `/api/found-items/{id}/claims` | S4 또는 S7에서 같은 S8 모달로 진입. 서버가 반환한 신청 ID로 S9의 내 신청을 조회 |
| GET `/api/me/lost-items?status=OPEN` | 학생 본인의 진행 중인 신고만 연결. S4에서 받은 ID가 이 목록에 있을 때 자동 연결 |
| GET `/api/me/summary`, `/api/me/lost-items`, `/api/me/found-items`, `/api/me/claims` | 계정 정보와 함께 서버 집계 및 활성 탭을 조회. 변경 성공 시 현재 탭과 집계 갱신 |
| GET·PUT·DELETE `/api/lost-items/{id}`, PATCH `/api/lost-items/{id}/close`, GET `/api/lost-items/{id}/matches` | 본인 신고 조회·수정·삭제·종료 및 매칭 결과 보기 |
| GET·PUT·DELETE `/api/found-items/{id}` | 상세·수정·삭제. 수정 때 교체 사진만 multipart의 `image`로 전송 |
| PATCH `/api/claims/{id}/cancel` | 본인의 대기 중인 신청 취소. 목록 및 집계를 서버에서 재조회 |

S8은 앞뒤 공백을 정리한 증빙을 Java와 동일한 UTF-16 기준 최대 1,000자로 검사한다. 미연결 신청은 `lostItemId`를 생략한다. 연결된 신고가 유효하지 않으면 제출을 막고 이유를 표시한다. 201 응답을 받은 신청은 마이페이지에서 확인한다. 네트워크 오류나 상태 충돌이 나면 증빙을 모달에 유지하고 최신 내역이나 상세를 확인하도록 안내한다.

S9의 습득물 목록에는 대기 신청 건수가 있으며 등록일과 수정용 카테고리·건물 ID는 상세에서 제공된다. 신청 목록은 물품 ID·이름·사진과 신청 상태·시각·전달 ID만 제공한다. 실제 모드의 목록은 연결된 분실 신고나 증빙을 표시하지 않는다. 습득물이 삭제돼도 과거 신청 정보가 남을 수 있으며 상세가 404면 기존 안내를 표시한다. S9에서 연결 신고 요약, 신청 물품의 카테고리 및 삭제 여부를 추가할지는 백엔드와 협의한다. 습득물의 등록 시각과 편집용 ID는 필요한 화면에서 상세를 조회하며, 소유 증빙은 수령 신청 POST의 본문으로만 전송한다.

본인의 OPEN 분실 신고는 수정·종료할 수 있다. 삭제 가능 여부는 진행 중인 연결 신청을 확인하는 서버 판단을 따른다. CLOSED 신고는 수정·삭제 및 새 신청 연결이 제한되며 작성자는 S4 매칭 결과를 볼 수 있다. STORED 습득물은 수정·삭제할 수 있으며, PENDING 신청만 취소할 수 있다. I6 당시 홈과 S9에서 실제 서버 ID로 열던 S10 준비 화면은 I8에서 전달 상세로 연결됐다.

| 환경 | 확인 범위 |
| --- | --- |
| 격리 Spring Boot·H2·Chrome | 학생 A·B의 신청이 각각 201로 저장됐으며 서로 다른 신청 ID를 받았다. 습득물 상태·대기 건수는 `STORED` 0 → `CLAIM_REQUESTED` 1 → `CLAIM_REQUESTED` 2 → `CLAIM_REQUESTED` 1 → `STORED` 0으로 바뀌었다. 두 신청 모두 `CANCELLED`로 남았고 목록과 요약의 재조회도 확인했다. 같은 학생의 중복·취소 후 재신청은 409였다. |
| 격리 환경 · 신고 및 권한 | 분실 신고 수정·매칭 재조회, 연결 신청에 따른 삭제 제한, 종료 후 기존 신청 유지와 수정·삭제 제한, 독립 신고 삭제를 확인했다. 습득물 수정은 기존 사진 유지와 교체를 모두 통과했다. 최종 삭제 뒤 홈·검색·매칭에서 빠졌고 상세는 404, 과거 신청은 계속 표시됐다. 비로그인·관리자 접근 제한, 타인 신고·취소 403 및 다른 탭의 데이터 제거를 확인했다. |
| 공유 서버 · GET | 카테고리 200과 비로그인 `/api/me/claims`의 401을 확인했다. |
| 모의 API · Chrome | 독립 목록 오류·재시도와 빈 목록, 서버 집계·전달 ID, 잘못된 신고 연결 제한, 일반 검색에서 OPEN 신고 선택, 연결 중단 및 중복 오류 후 재전송 제한, 세션 만료를 확인했다. |
| 정적·회귀 | `npm run dev`, demo·api 빌드, 린트, 기존 22건과 I6 6건의 자동화 테스트를 확인했다. Chrome 375·390·430·768·1440px에서 수령 신청, 신청/신고 목록, 수정 및 확인 모달을 확인했다. 1440·390px에서 S1~S10·A1~A4 주요 데모와 습득물 수정 미리보기를 확인했다. |

최종 검토에서 모의 빈 목록의 집계와 목록을 일치시켰다. 정상 빈 목록은 집계 0·0·0과 함께 확인했다. 독립적인 목록 오류 검증에서는 집계 3·4·7을 유지하고 503 오류를 표시했으며, 재시도 후 서버 모의 응답의 신청 7건이 표시됐다. 실제 모드의 집계는 `GET /api/me/summary`를 사용한다.

I7에서 관리자 심사·주인 확정 이후 상태 전이를 검증했다. I8은 학생 전달 진행, I9는 알림 연동이다. I10의 발표용 실기기 검증에는 스마트폰 키보드, 사진 보관함 선택, HEIC 안내를 포함한다. 공유 MySQL의 신청·취소·수정·삭제는 팀이 합의한 테스트 계정과 데이터로 검증한다.

## I5 · 습득물 등록(S5)와 사진 업로드

프론트엔드 기준은 `808d2113de89253584e2815bd14a170059502fa6`, 백엔드 기준은 `983dcf1b57bd926a02a38f293afdb8efffde1613`이다. [API v1.9](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md) · [등록 서비스](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/founditem/FoundItemService.java) · [ImageStorage](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/common/file/ImageStorage.java)

- S5는 학생 세션으로 진입한다. S3와 같이 `GET /api/categories`, `GET /api/buildings`를 조회하고, 실제 ID를 사용한다. 기타 건물을 포함한다. 물품명과 세부 위치는 각 100자, 설명은 1,000자까지다. 습득 시각은 한국 시간으로 검증해 `+09:00`을 붙인다.
- API 모드는 .jpg·.jpeg·.png 한 장과 5,242,880바이트 이하를 허용한다. 확장자, MIME, 헤더 일치와 브라우저 디코딩을 검사한다. 데모는 WebP 미리보기도 지원한다. 미리보기 Object URL은 사진을 변경·제거하거나 화면에서 나갈 때 해제한다.
- `POST /api/found-items`에 공통 FormData 변환을 사용한다. `itemName`, `categoryId`, `buildingId`, `foundAt`, `image`를 보내고 빈 선택 항목은 생략한다. 브라우저가 multipart 경계를 붙이며 공통 클라이언트는 세션 쿠키를 포함한다. 확인과 제출 상태를 잠가 중복 POST를 막는다.
- 정상 등록 응답의 ID로 S7에 이동한다. 상세를 실패하면 등록 완료와 상세 조회 실패를 구분해 안내하고 `GET /api/found-items/{id}`만 재시도한다. 연결이 끊겨 저장 여부를 확인할 수 없는 경우 입력과 사진을 유지한다. 홈·검색은 기존 `GET /api/found-items`를 사용하며 서버 사진을 기존 `/uploads` 경로로 표시한다.

| 환경 | 검증 결과 |
| --- | --- |
| 격리 Spring Boot · 메모리 H2 · 임시 업로드 폴더 · Chrome | 대문자 확장자의 PNG·JPEG를 각각 201로 등록했다. 201의 ID로 상세를 조회했고, STORED·isMine·own-item과 한국 시간 응답을 확인했다. UUID URL의 HTTP 200, MIME, 업로드 원본과 동일한 바이트, 상세 표시·확대, 홈 최근 및 키워드·건물·카테고리 필터 검색, 다른 학생 조회를 확인했다. 기존 분실 신고를 다시 조회하면 다른 학생이 등록한 신규 습득물이 포함되고 자기 등록 물품은 제외됐다. |
| 공유 Spring Boot · GET | I5 구현 검증에서 카테고리 5개·건물 17개와 미인증 목록 401을 확인했다. 최종 검토에서는 원격 터널의 TLS 연결이 끊겨 재조회 응답을 확인하지 못했다. |
| 모의 API · Chrome / 자동화 | 폼 및 카탈로그 오류, 파일 다중 선택·드롭, 손상 파일, 사진 교체·제거와 Object URL 해제, 413·HTML·연결 오류, 201 이후 상세 GET만 재시도, 세션 만료를 검사했다. 기존 테스트 17건과 I5 신규 5건이 통과했다. |
| 화면·회귀 | Chrome 375·390·430·768·1440px의 초기 폼·오류·미리보기 및 하단 버튼을 확인했다. PC·모바일 독립 데모 및 기존 습득물 수정 미리보기를 검증했다. |

초기 검색 캡처의 ‘I5 검증 이어폰’ 3건은 같은 격리 서버에서 브라우저 검증을 세 차례 실행하면서 동일한 검색 조건의 테스트 등록이 누적된 결과다. 새 H2로 최종 재검증했을 때 검색 건수는 0→1→2→3이었다. 매 실행에서 제출 이벤트를 연속 두 번 호출했으며, 서버로 전송된 POST는 실행당 1건이고 저장된 세 물품의 ID는 각각 달랐다. 이 중 한 건은 등록 직후 상세 조회 실패를 모의로 주입한 상태에서 상세 GET만 재시도했다.

최종 검토에서 `npm run dev`, demo·api 빌드, 린트, 자동화 테스트 22건, Git diff 공백 검사를 통과했다. Chrome 1440·390px에서 S1~S10·A1~A4 주요 시연과 마이페이지의 습득물 수정 미리보기를 재확인했다.

공유 MySQL과 발표용 저장 경로에서의 등록 검증은 팀 합의 후 진행한다. 물리 스마트폰의 사진 보관함 선택과 HEIC 안내는 I10 검증 대상이다. I6에서 습득물 수정·삭제, 수령 신청과 마이페이지를 연결하고 ‘내 습득 신고’에 신규 물품이 표시되는 것을 검증했다.

## I4 · 분실 신고(S3)와 자동 매칭(S4)

프론트엔드 기준은 `1f3069e88b7f3a1ba30b62584559a298e798d43b`, 백엔드 기준은 `983dcf1b57bd926a02a38f293afdb8efffde1613`이다. [API v1.9](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md) · [분실 신고 및 매칭 소스](https://github.com/benerd03/HS-Lost-Find-Back/tree/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/lostitem)

| 요청 | 화면 동작 |
| --- | --- |
| GET `/api/categories`, GET `/api/buildings` | S3의 서버 카테고리와 건물 목록. 기타 포함. `demoSelectable`은 S10용 |
| POST `/api/lost-items` | 학생 신고 등록. 201의 숫자 `lostItemId`로 S4에 진입하고 응답의 후보를 사용 |
| GET `/api/lost-items/{id}` | 작성자 권한 검증과 분실 신고 요약 |
| GET `/api/lost-items/{id}/matches` | S4 직접 접근·새로고침·후보 재조회. S7의 돌아가기 링크도 이 경로로 연결 |

S3는 물품명 100자, 세부 위치 100자, 설명 1,000자를 검사한다. 필수 항목과 카탈로그 ID를 확인하고, 선택 항목은 공백을 정리한 뒤 값이 비어 있으면 JSON에서 생략한다. 서버는 생략된 항목을 null로 저장한다. 분실 시각은 입력한 한국 현지 시각에 `+09:00`을 붙여 전송한다. 서비스에는 서버 시계 기준 1분 허용 범위가 있고 입력 화면은 현재 시각보다 이후의 선택을 제한한다. 서버의 `FUTURE_DATE`는 날짜 항목에 표시한다. 응답이 끊기면 입력값과 저장 가능성 안내를 남긴다.

등록 응답은 현재 인증 화면의 메모리에만 유지한다. 작성자 확인 후 서버가 반환한 최대 세 후보의 순서, 점수, 근거와 유형·배점을 사용한다. S4 조회에 실패해도 201 등록 완료 안내는 유지되며, 재시도는 조회만 실행한다. 403·404에서는 신고와 후보를 숨긴다. 종료 신고도 백엔드 `findOwned`를 통해 작성자 후보 조회가 가능하다. 서버는 이미 신청·거절·취소 이력이 있는 후보도 반환하며 S4에서 상태를 표시한다. S7에 `lostReportId`를 전달하고 ‘매칭 결과로 돌아가기’를 제공한다.

| 검증 환경 | 결과 |
| --- | --- |
| 격리 Spring Boot 3.5.16 · 메모리 H2 · Vite · Chrome | 시연 초기 데이터와 학생 A로 ‘에어팟’, 전자기기, 인문사회관, 전날 13:00 등록. 201의 실제 순위는 에어팟 프로 90점, 에어팟 맥스 60점, 갤럭시 버즈2 60점. 1위 근거는 카테고리·건물·물품명 각각 30점. 브라우저 시간대를 미국으로 설정해도 한국 시간 13:00이 일치했다. |
| 동일 격리 환경 | 추천 0건에서도 신고 요약 유지, 서버 사진, S7 이동·복귀, 직접 접근·새로고침, 관리자 차단 및 401·403·404 확인. 두 탭에서 로그아웃·계정 전환 후 이전 신고가 사라졌다. |
| 실제 원격 Spring Boot · 읽기 검증 | 학생 세션 복원, 홈 최근 3건, 검색·상세 왕복과 페이지 크기 복원을 확인했다. S3 카테고리 5개·건물 17개와 기타 선택지, 없는 신고의 404를 확인했다. 확인 시점 학생 A의 기존 신고는 0건이었다. |
| 로컬 모의 API · Chrome | 필수값·최대 길이·미래 일시, 카탈로그 장애·재시도, 서버 400·연결 중단, 입력 유지·중복 제출 차단, 201 이후 상세·매칭 조회 장애 복구, 1·2건 및 신청 이력별 표시, 사진 대체, 세션 만료 확인. |
| 반응형·정적·회귀 | 375·390·430·768·1440px 브라우저 검사. 모바일에서 등록 버튼과 마지막 상세 링크가 하단 내비게이션 위로 스크롤됐다. 1440·390px 독립 데모에서 S1~S10·A1~A4의 주요 흐름을 확인했다. `npm run dev`, demo·api 빌드, 린트, Git diff 공백 검사를 통과했다. 자동화 테스트는 기존 11건과 I4 6건이 모두 통과했다. |

재현하려면 개발 프록시를 격리된 Spring Boot에 연결하고 시연 초기 데이터로 학생 A가 S3에서 분실 신고를 등록한다. S4 도착 후 새로고침하고 추천 상세를 연 뒤 돌아가기 링크로 복귀한다. `npm test`로 입력, JSON 계약, 순위·근거와 조회 오류를 재검증할 수 있다. [백엔드 시연 대본](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/docs/DEMO_SCENARIO.md)

공유 MySQL에 새 신고를 생성하는 재현은 팀이 합의한 테스트 데이터로 진행한다. I5에서 습득물 등록과 사진 업로드를 연결했다. 수령 신청 저장과 분실 신고 관리 화면 연동은 I6 범위다.

## I3 · 홈, 습득물 검색(S6), 상세(S7) 조회

통합 전 프론트엔드 기준 커밋은 `c887df02926421ee18241373e563d91ef0f5f5b3`, 검증한 백엔드 커밋은 `983dcf1b57bd926a02a38f293afdb8efffde1613`이다. 기획 확정안 FR-03, 초기 API 명세 v1의 조회 계약, v1.9 명세와 Spring 조회 구현을 대조했다. [API v1.9](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md) · [습득물 Controller·DTO·Service](https://github.com/benerd03/HS-Lost-Find-Back/tree/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/founditem)

| 조회 | 화면 동작 |
| --- | --- |
| GET `/api/found-items?size=3` | 로그인한 홈에서 등록순 상위 3건, 사진·분류·장소·습득 일시·상태 표시 |
| GET `/api/categories`, GET `/api/buildings` | 서버 ID로 홈 카테고리 및 S6 건물·카테고리 필터 구성 |
| GET `/api/found-items` | keyword, buildingId, categoryId, page, size 전송. 응답의 items, page, size, totalCount로 화면과 페이지 이동 구성 |
| GET `/api/found-items/{id}` | 상세, 사진 확대·대체 화면, 소유·신청 이력·상태별 안내 |
| GET `/api/me/summary`, GET `/api/me/handovers` | 학생 홈에서 진행 중 건수를 조회하고, 최신 전달이 있으면 기존 S10 경로로 이동. 전달 데이터 및 조작 화면 연결은 후속 단계에서 진행 |

### 계약과 화면에 반영한 차이

- 정렬은 서버의 `createdAt DESC, id DESC`를 따른다. 목록 DTO는 `foundAt`을 제공하므로 실제 홈과 검색 카드에 ‘습득 일시’를 날짜 앞에 표시한다. 서버가 오프셋 없이 보내는 교내 현지 시각은 Asia/Seoul로 해석한다.
- 검색은 건물·카테고리 ID 일치와 물품명·설명 키워드 부분 일치를 AND로 조합한다. 삭제 및 CLAIMED 건은 목록에서 제외되고, 삭제되지 않은 CLAIMED 상세는 조회할 수 있다. 페이지 번호는 0부터 시작하고 서버의 size 범위는 1~100이다.
- 최신 상세 DTO는 초기 v1 PDF의 `isMine`, `myClaimStatus`에 `claimEligibility`를 추가했다. 실제로 관리자 상세 응답도 `allowed`를 반환한다. 화면에서는 학생 역할, 소유권, 신청 이력, 물품 상태 및 서버 판정을 모두 확인한다. 신청 가능한 학생에게는 제출 준비 안내를 제공한다.
- 상세 DTO에는 습득자의 이름·전화번호가 없다. 사진은 공통 설정을 거쳐 `/uploads/...`로 표시하며 사진이 없거나 로드에 실패하면 대체 UI를 표시한다.
- 완료 건 제외, 상세 접근 권한, 페이지 규칙은 v1.9 명세와 구현이 일치했다. 운영 화면은 접근이 확인된 뒤 조회하며 오류 발생 시 메시지와 재시도를 표시한다.

### 검증 결과

| 환경 | 확인 결과 |
| --- | --- |
| 실제 공유 Spring Boot · 로컬 Vite 프록시 · Chrome | 카테고리 5개·건물 17개, 최근 3건, 검색 전체 13건 확인. 키워드·건물·카테고리·복합 조건, 빈 결과, size=1의 다음 페이지, 상세에서 URL 조건 복원, 없는 ID 404, 이미지 다운로드·표시 확인 |
| 실제 세션 | 비로그인 홈의 공개 카탈로그와 보호 목록 401, 학생·습득자·관리자 상세와 새로고침·로그아웃 확인. 학생은 신청 안내, 본인 습득물은 차단, 관리자는 학생 전용 안내. 학생 요약은 응답 건수와 일치했고 확인 계정의 진행 중 전달은 0건 |
| 로컬 모의 API · Chrome | 375·390·430·768·1440px에서 긴 이름·건물명, 하단 내비게이션과 페이지 버튼, 빈 목록·오류·재시도, 누락·깨진 사진, 진행 중 전달 링크, 기존 신청·수령대기·수령완료, 늦은 검색 응답과 브라우저 앞뒤 이동 확인 |
| 데모 · Chrome | 1440·390px에서 S1~S10과 A1~A4 및 신고→매칭→상세→신청 미리보기, 습득 사진, 양측 전달 완료 확인. API·업로드 요청과 페이지 오류 0건 |
| 개발·정적 검사 | Vite 실행, demo·api 빌드, lint, Node 테스트 11건. 기존 인증 테스트 7건과 I3 조회 테스트 4건 |

2026-12-02 통합 검토에서 검색 조건을 비운 `GET /api/found-items?size=100`과 관리자 목록·집계를 대조했다. 관리자 목록 14건은 보관중 12건, 수령신청 1건, 수령대기 0건, 수령완료 1건이었다. 두 목록의 물품 ID를 비교한 결과 학생 검색에서 빠진 물품은 수령완료 1건이었다. 시연 대본의 14건과 검색의 13건은 이 상태 필터로 설명된다. [시연 대본](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/docs/DEMO_SCENARIO.md) · [검색 조건](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/founditem/FoundItemSearch.java)

실제 서버가 제공한 시연용 사진이 개발 프록시의 `/uploads`를 통해 표시되는지 확인했다. Chrome의 375·390·430px 화면에서 끝까지 스크롤했을 때 홈 마지막 카드, 목록의 다음 페이지 버튼, 상세의 수령 신청 버튼이 하단 고정 메뉴 위에 보였다. 768·1440px에서도 목록과 상세에 가로 넘침이 없었다.

두 Chrome 탭에서 같은 물품 상세를 열어 학생 로그아웃 후 내용이 사라지고, 관리자 로그인 후 학생 전용 신청 버튼이 비활성화되는 것을 확인했다. 관리자 탭을 새로고침한 뒤에도 역할이 유지됐다. 원격 터널의 일시적인 TLS 연결 중단 후 재검증에서 학생·관리자 로그아웃 모두 200, 로그아웃 직후 보호 목록은 401이었다.

### 재현과 미완료 검증

1. 아래 개발 프록시 표의 API 모드로 Vite를 시작한다. 기존 학생 계정으로 로그인 후 홈에서 실제 카테고리를 선택한다.
2. `/found?size=1`에서 다음 페이지를 열고 카드의 상세로 이동한 뒤 목록으로 돌아온다. 필터·페이지가 URL에 보존된다. 필터를 새로 제출하면 첫 페이지에서 시작한다.
3. `npm test`로 API 응답 변환과 오류, 검색 파라미터·페이지, 수령 신청 판정, 취소 요청을 재검증한다. `VITE_DATA_MODE=demo`로 재시작하면 독립 시연 화면을 확인할 수 있다.

공유 DB에서 로그인·로그아웃과 조회를 검증했다. 실제 신규 가입, 30분 만료, 발표용 스마트폰에서의 쿠키 왕복은 I2에서 이월한다. 이미 신청한 물품·수령대기·수령완료 화면 및 진행 중 전달 링크는 모의 환경으로 검증했다.

이후 I4에서 분실 신고·자동 매칭을 연결했고 I6에서 S7의 실제 수령 신청 제출을 연결했다.

I2·I3는 App.tsx, HomePage.tsx, studentApiAdapters.ts, package.json, README.md와 이 문서를 함께 변경했다. SessionPage.tsx는 I2의 접근 제어에서 S6·S7 조회로 이어진다.

| I3 변경 파일 | 내용 |
| --- | --- |
| `src/pages/HomePage.tsx`, `FoundItemsPage.tsx`, `FoundItemDetailPage.tsx`, `SessionPage.tsx` | 실제 홈·목록·상세 조회, 접근 제어와 오류 상태 |
| `src/components/ActionCards.tsx`, `CategoryNavigation.tsx`, `RecentFoundItems.tsx`, `FoundItemCard.tsx` | 실제 카테고리·물품 카드 및 전달 경로 |
| `src/app/App.tsx`, `foundItemRoutes.ts`, `src/hooks/useReadQuery.ts` | 화면 연결, URL 검색 조건 및 요청 취소 |
| `src/services/foundItems.ts`, `src/utils/studentApiAdapters.ts`, `claimEligibility.ts`, `src/types/foundItem.ts` | 조회 응답 변환과 신청 가능 조건 |
| `src/styles/global.css`, `home-sections.css`, `tests/found-items.test.mjs`, `package.json`, `README.md`, 이 문서 | 반응형 스타일, 테스트, 재현·검증 기록 |

## I2 · 실제 세션 인증

2026-12-02 기준 프론트엔드 `main`은 `c887df02926421ee18241373e563d91ef0f5f5b3`, 백엔드 `main`은 `983dcf1b57bd926a02a38f293afdb8efffde1613`이다. 백엔드의 인증 컨트롤러, 가입 요청 검증, API 명세와 팀 시연 시나리오를 기준으로 확인했다. [인증 소스](https://github.com/benerd03/HS-Lost-Find-Back/tree/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/auth)

### 실행과 접근 권한

- 기본값 `VITE_DATA_MODE=demo`는 S1~S10·A1~A4의 독립 시연용이다. 실제 세션을 사용하려면 `.env.local`에 `VITE_DATA_MODE=api`를 설정하고 아래 개발 프록시 표에서 대상을 선택한 뒤 Vite를 재시작한다. 빌드 시에도 데이터 모드가 결정된다.
- 실제 모드에서는 홈·이용 안내·로그인·학생 가입이 공개된다. 습득물 검색·상세는 인증된 양쪽 역할, 신고·내 신청·전달은 학생, 관리자 레이아웃은 관리자에게 제공한다. 업무 화면에는 실제 데이터 연동 전까지 준비 안내를 표시한다. 명시적인 개발 시연 경로는 예시 데이터만 사용한다.
- 학생은 로그인 전에 요청했던 허용된 내부 경로 또는 홈으로, 관리자는 대시보드로 이동한다. 계정 메뉴의 로그아웃으로 세션을 종료한 뒤 다른 역할로 로그인할 수 있다.

### 인증 요청과 상태

| 요청 | 성공 처리 | 오류 처리 |
| --- | --- | --- |
| POST `/api/auth/signup` | 201과 가입 학번 확인 후 폼 초기화, 로그인 링크 제공 | 8자리 학번, 비밀번호 영문·숫자 8~64자, 이름 30자·학과 50자 이내, 010-0000-0000 형식 검사. 중복은 학번 필드로 포커스, 서버 검증 실패는 메시지 표시 |
| POST `/api/auth/login` | 학번·관리자 ID를 loginId로 변환하고 응답 역할로 이동 | LOGIN_FAILED는 계정·비밀번호 공통 오류, 네트워크 실패는 별도 안내 |
| GET `/api/auth/me` | 페이지 시작·브라우저 뒤로 가기 캐시 복귀 시 계정 복원 | 확인 중에는 보호 화면을 가리고, 서버 오류 시 재시도 제공 |
| POST `/api/auth/logout` | 성공 응답 후 계정 상태 해제, 보호 요청 무효화, 로그인 화면 이동 | 연결 실패는 현재 계정과 재시도 가능한 로그아웃 버튼 유지 |

`src/services/session.ts`와 `useAuth`가 확인 중·비로그인·학생/관리자·만료·확인 실패를 공유한다. 인증 판단은 서버 응답을 따른다. 브라우저가 HttpOnly 쿠키를 관리하고 공통 클라이언트는 credentials를 포함하며 사용자별 응답의 HTTP 캐싱을 끈다. 보호 요청의 LOGIN_REQUIRED와 SESSION_EXPIRED는 현재 사용자 상태를 해제한다. FORBIDDEN은 해당 요청의 권한 오류로 처리한다. 로그인 실패는 다른 요청의 세션 상태를 바꾸지 않는다.

계정 변경 시 이전 보호 요청을 취소하고, 다른 탭에는 사용자 정보 없이 재확인 신호를 보낸다. 마지막 인증 확인 후 30분이 지난 상태에서 화면에 복귀하거나 조작하면 서버에 다시 확인한다. 유휴 상태에서 세션을 연장하는 주기적인 인증 조회는 수행하지 않는다.

### 검증 기록

| 환경 | 확인한 결과 |
| --- | --- |
| 실제 원격 Spring Boot · 로컬 Vite 프록시 · Chrome | 학생 A·B, 습득자, 관리자 모두 로그인 200, 브라우저의 HttpOnly JSESSIONID 발급, 페이지 이동·새로고침 후 /me 200 및 동일 계정·역할 복원, 로그아웃 200과 쿠키 제거, 이후 보호 목록 401 LOGIN_REQUIRED를 확인했다. 잘못된 비밀번호는 401 LOGIN_FAILED였다. |
| 실제 권한 | 학생 세 계정의 관리자 집계 조회, 관리자의 학생 신청 목록 조회가 각각 403 FORBIDDEN이었다. 화면에서도 양방향 접근을 제한했다. |
| 로컬 모의 응답 · Chrome | 가입 201·중복 409·입력 검증 400, 연결 실패·복구, 중복 제출, 보호 요청의 세션 만료, 로그아웃 실패 후 계정 유지를 확인했다. 375·390·430·768·1440px에서 로그인 탭, 가입 폼 포커스·비밀번호 표시, 계정 이동과 가로 넘침을 검사했다. |
| 기본 데모 · Chrome | 1440·390px에서 S1~S10·A1~A4, 신고→매칭→상세→신청 미리보기, 습득 사진, 양측 전달 완료를 확인했다. API·uploads 요청과 페이지 오류는 0건이었다. |
| 운영 빌드 · 로컬 모의 응답 | 두 브라우저 탭의 로그인·로그아웃 동기화를 확인했다. API 모드 운영 빌드에서 /admin/demo, /handover/demo, /report/lost/matches/demo는 양쪽 역할 모두 페이지 없음으로 표시됐다. |
| 반복 실행 | `npm test`의 7개 테스트로 가입 요청 필드, 세션 오류, 중복·늦은 응답, 유휴 후 재확인, 로그아웃 실패 및 경로 제한을 재검증할 수 있다. |

공유 DB에 새 계정을 생성하지 않았다. 실제 가입의 DB 반영은 전용 테스트 환경에서, 30분 유휴 만료와 실제 모바일 브라우저의 쿠키 정책은 발표 리허설에서 확인할 항목이다. I3부터 인증 상태와 공통 요청 함수를 사용해 업무 화면을 차례로 연결한다.

## I1 · 명세 대조 당시 기록

2026-12-02에 프론트엔드 `main`의 `8b2ae381b9`와 백엔드 `main`의 `983dcf1b57`를 확인했다. 백엔드 명세의 메서드·경로 45개를 Spring 컨트롤러 및 프론트엔드 서비스와 대조했다. 기존 화면용 요청 41개는 메서드와 경로가 모두 일치한다. 추가된 4개는 화면 밖에서 사용하는 운영·시연 관리 API다. [프론트엔드 기준 커밋](https://github.com/developer-sw/hanseo-lost-found-frontend/commit/8b2ae381b9cf4c457e4b1512b6e5389d7b7c73a0) · [백엔드 명세](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md) · [백엔드 소스](https://github.com/benerd03/HS-Lost-Find-Back/tree/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound)

## 개발 프록시

프로젝트 루트의 `.env.local`에 아래 값 중 한 구성을 적용하고 `npm run dev`를 다시 실행한다. `.env.local`은 Git 제외 대상이다.

| 환경 | VITE_DATA_MODE | ENABLE_DEV_API_PROXY | DEV_API_PROXY_TARGET | VITE_API_BASE_URL |
| --- | --- | --- | --- | --- |
| 독립 데모 (기본) | `demo` | `false` | 생략 | 빈 값 |
| 팀원 노트북의 Spring Boot | `api` | `true` | `https://urgency-shininess-those.ngrok-free.dev` | 빈 값 |
| 발표용 같은 노트북 | `api` | `true` | `http://localhost:8080` (기본 대상) | 빈 값 |

Vite 개발 서버는 같은 출처의 `/api`와 `/uploads`를 동일한 대상으로 전달한다. `changeOrigin`은 업스트림 Host를 맞추고, 세션의 Cookie·Set-Cookie는 그대로 전달한다. HTTPS `.ngrok-free.dev` 대상에만 `ngrok-skip-browser-warning: true`를 보낸다. 프론트엔드 터널 허용 호스트는 `implement-tableware-staunch.ngrok-free.dev` 하나다. 빌드 미리보기의 프록시는 비어 있다. 운영 배포 시 웹 서버에서 두 경로를 별도로 설정해야 한다.

개발 서버가 표시한 포트에서 다음 GET으로 접속을 확인한다. 정상 응답은 HTTP 200, JSON, `success: true`와 목록이다. HTML이나 게이트웨이 오류가 오면 Vite 재시작 여부와 대상 주소, 팀원의 Spring Boot·ngrok 실행 상태를 확인한다.

```powershell
curl.exe -i http://localhost:5173/api/categories
curl.exe -i http://localhost:5173/api/buildings
```

## 버전별 계약 변경

| 버전 | 화면 연동에 영향을 주는 변경 |
| --- | --- |
| v1.2 | 준비 상태 재요청 시 연장 금지, 습득물 소프트 삭제, 진행 신청과 연결된 분실 신고 삭제 제한, 중복 종료 거부, 습득물 행 잠금과 최근 진행 전달 선택 규칙 확정 |
| v1.3 | 보행 그래프 도입, S10의 본인·상대 도보 시간과 계산 방식 추가, 출입구 기반 시연 건물 선택 및 그래프 관리 API 3개 |
| v1.4 | 내 활동·알림 등 `/api/me/**`는 학생 전용. 활동 요약은 진행 건만 집계하고 신청 취소 결과를 반환 |
| v1.5 | A2는 모든 신청 집계, A3 묶음은 해당 물품의 모든 신청을 오래된 순으로 반환. 확정 충돌 판정과 자동 거절 사유, 거절 요청 본문 생략 가능 |
| v1.6 | S10은 학생 당사자 전용, 직선거리 대체 시 도보 시간은 null. 습득자가 수령완료 호출 시 403 우선. A4에 양측 준비 만료 시각 제공 |
| v1.7 | 알림 4개 응답과 학생 권한 확정. 읽음 처리는 변경된 항목, 전체 처리는 변경 건수를 반환 |
| v1.8 | 그래프와 대체 추천 구현, 도달 불가능한 노드의 기준 및 CSV 검증 오류 형식 확정 |
| v1.9 | 관리자 시연 데이터 초기화 1개 추가. 시연 모드 전용 |

## 엔드포인트 대조표

`{id}`는 해당 리소스의 숫자형 DB ID다. 표의 변경 여부는 프론트엔드 연동 코드 기준이다. 로그인 API의 학번·관리자 ID는 문자열이고, 역할은 `STUDENT` 또는 `ADMIN`이다. 학생·관리자 화면의 데모 서비스와 실제 요청 함수는 독립적으로 호출한다.

| API | 기존 v1.1 구현 | 최신 v1.9 계약 | 수정 필요 여부 | 조치 |
| --- | --- | --- | --- | --- |
| `POST /api/auth/signup` | registerStudent | 공개. studentId/password/name/department/phone → 201 및 studentId. 자동 로그인 없음 | 아니오 | I2에서 가입 검증 연결 |
| `POST /api/auth/login` | login | 공개. role/loginId/password → role/loginId/name/department 및 세션 쿠키 | 아니오 | 401 LOGIN_FAILED 분리 유지 |
| `POST /api/auth/logout` | logout, 응답 무시 | 로그인. 세션 무효화 및 쿠키 삭제, data=null | 예 | 전송 타입 null, 호출자는 void |
| `GET /api/auth/me` | 세션 사용자 조회 | 로그인. 관리자 department는 null | 아니오 | I2 세션 복원에 사용 |
| `GET /api/categories` | listCategories | 공개. categoryId/name 배열 | 아니오 | 실제 목록의 숫자 ID와 선택지 변환 검증 |
| `GET /api/buildings` | listBuildings | 공개. buildingId/name/demoSelectable 배열 | 아니오 | 실제 선택 가능 플래그 보존 검증 |
| `POST /api/found-items` | create, FormData | 학생. itemName/categoryId/buildingId/foundAt/image 필수, locationDetail/description 선택 → 201 및 foundItemId | 아니오 | 폼의 파일 정책은 I5에서 맞춤 |
| `GET /api/found-items` | list | 로그인. buildingId/categoryId/keyword AND 검색, page/size, 최신순, CLAIMED·삭제 제외 | 아니오 | 비로그인 401 실측 |
| `GET /api/found-items/{id}` | getById, 신청 상태 변환 | 로그인. isMine/myClaimStatus 및 서버 claimEligibility 제공 | 예 | API 출처 분기에서 신청 이력·closed 우선 표시 |
| `PUT /api/found-items/{id}` | update, 응답 무시 | 등록 학생, STORED. 등록과 같은 multipart, 교체 이미지 선택. data=null | 예 | 전송 타입 null |
| `DELETE /api/found-items/{id}` | remove, 응답 무시 | 등록 학생, STORED. 소프트 삭제 후 상세 404, data=null | 예 | 전송 타입 null, ITEM_LOCKED 보존 |
| `POST /api/lost-items` | create | 학생. 숫자 categoryId/buildingId, itemName/lostAt, 선택 설명·위치 → 201 및 lostItemId/matches | 아니오 | 서버 점수·근거·순서 보존 |
| `GET /api/lost-items/{id}` | getById | 본인. 카테고리·건물 ID/이름, 상태, 분실·등록 시각, 선택 설명·위치 | 아니오 | 기존 상세 DTO 유지 |
| `PUT /api/lost-items/{id}` | update, void | 본인 OPEN. 수정 후 상세 반환. CLOSED는 409 | 예 | 상세 DTO 반환 |
| `DELETE /api/lost-items/{id}` | remove, 응답 무시 | 본인 OPEN. 진행 신청이 있으면 LOST_ITEM_HAS_CLAIM. 성공 data=null | 예 | 전송 타입 null, 서버 오류 보존 |
| `GET /api/lost-items/{id}/matches` | getByReportId | 본인. matches 배열, 후보가 없으면 빈 배열 | 아니오 | 서버 정렬 유지 |
| `PATCH /api/lost-items/{id}/close` | close, void | 본인 OPEN. 종료된 상세 반환, 다시 종료하면 LOST_ITEM_CLOSED | 예 | 상세 DTO 반환 |
| `POST /api/found-items/{id}/claims` | create | 학생. ownershipEvidence, 선택 lostItemId → 201 및 claimId/PENDING | 아니오 | 거절·취소 이력도 중복 신청 409 |
| `PATCH /api/claims/{id}/cancel` | cancel, void | 신청자 본인 PENDING → claimId/CANCELLED | 예 | 취소 결과 DTO 반환 |
| `GET /api/me/summary` | getSummary | 학생. OPEN 분실, 미완료·미삭제 습득, PENDING/APPROVED 신청 수와 가장 최근 진행 중 전달 ID 또는 null | 아니오 | 서버 집계 사용 |
| `GET /api/me/lost-items` | listLostItems | 학생. 선택 status 필터, 본인 상세 배열 | 아니오 | OPEN 필터 유지 |
| `GET /api/me/found-items` | listFoundItems | 학생. 목록 항목 + PENDING 수 claimCount, nullable handoverId | 아니오 | A2의 전체 신청 수와 구별 |
| `GET /api/me/claims` | listClaims | 학생. claimId/status/requestedAt/foundItem/handoverId 배열 | 아니오 | 선택 전달 ID 보존 |
| `GET /api/me/handovers` | listActive | 학생 본인의 진행 중 전달 목록. 각 항목은 S10 전체 응답 | 예 | 추천 건물의 도보 정보 보존 |
| `GET /api/handovers/{id}` | getById, 건물 ID/이름 | 학생 당사자. 역할·serverNow·양측 준비 상태·추천·완료 시각 | 예 | S10 추천 DTO 및 변환 확장 |
| `POST /api/handovers/{id}/ready` | setReady | 당사자. lat/lng 또는 시연용 buildingId. 아직 유효하면 409, 성공 시 S10 응답 | 예 | 동일 S10 응답 타입 적용 |
| `POST /api/handovers/{id}/reset` | resetPlace | 당사자. WAITING이면 본인 준비만 해제, PLACE_SET이면 양측·장소 초기화 → S10 응답 | 예 | 서버의 상태·nullable 건물 보존 |
| `POST /api/handovers/{id}/receive` | receive | OWNER. WAITING 또는 PLACE_SET → DONE 및 S10 응답 | 예 | 장소 없이 수령한 경우도 허용하는 타입 |
| `GET /api/me/notifications` | list | 학생. 최근 30건, notificationId/type/message/isRead/createdAt/link, 목적지 없으면 link=null | 아니오 | 메시지·nullable 링크 유지 |
| `GET /api/me/notifications/unread-count` | getUnreadCount, unknown | 학생. unreadCount 숫자 | 예 | 개수 DTO 반환 |
| `PATCH /api/me/notifications/{id}/read` | markRead, void | 학생 본인. 변경된 알림 항목 1개, 이미 읽어도 200 | 예 | 알림 DTO 반환 |
| `PATCH /api/me/notifications/read-all` | markAllRead, void | 학생. updatedCount 숫자 | 예 | 변경 건수 DTO 반환 |
| `GET /api/admin/summary` | getSummary | 관리자. counts에 습득물 상태 4종 집계와 total | 아니오 | 기존 집계 계약 유지 |
| `GET /api/admin/found-items` | list | 관리자. status/page/size, createdAt과 모든 상태의 신청 수 포함 | 아니오 | 페이지 DTO 유지 |
| `GET /api/admin/found-items/{id}` | getById | 관리자. 목록 항목에 description, finder의 문자열 studentId/name 추가 | 아니오 | 기존 상세 DTO 유지 |
| `GET /api/admin/claims` | list | 관리자. claimStatus/foundItemId로 묶음을 선택. 각 묶음의 모든 신청을 오래된 순으로 제공 | 아니오 | 묶음·순서 유지 |
| `GET /api/admin/found-items/{id}/claims` | getByFoundItemId | 관리자. item/handoverId/claims 한 묶음, processedAt·연결 분실물 nullable | 아니오 | 기존 묶음 DTO 유지 |
| `POST /api/admin/claims/{id}/approve` | approve | 관리자. 승인·타 신청 거절·WAITING 전달 생성, closedLostItemId 또는 null | 아니오 | 409 코드와 결과 DTO 보존 |
| `POST /api/admin/claims/{id}/reject` | reject | 관리자. 선택 reason(255자 이내), 본문 생략 가능. REJECTED와 갱신된 물품 상태 | 아니오 | 이유가 없으면 빈 객체 가능 |
| `GET /api/admin/handovers` | list, 준비 시각 미전달 | 관리자. status/from/to(확정일 양끝 포함), summary/items 및 양측 readyUntil | 예 | A4 변환에 양측 시각 보존 |
| `GET /api/admin/handovers/{id}` | getById, 준비 시각 미전달 | 관리자. 목록 항목과 동일, building은 ID/이름 또는 null | 예 | A4 전용 변환 사용 |
| `GET /api/admin/path-graph` | 없음 | 운영 관리자. 노드·간선·후보 수, computedAt, unreachableNodes/buildingsWithoutEntrance | 화면 밖 | 계약 기록 |
| `POST /api/admin/path-graph/rebuild` | 없음 | 운영 관리자. CSV 재검증·재계산 후 그래프 상태 반환. 검증 실패는 400 | 화면 밖 | 계약 기록 |
| `GET /api/admin/path-graph/route` | 없음 | 운영 관리자. fromNode/toBuilding 코드 → seconds/nodes, 경로나 코드가 없으면 404 | 화면 밖 | 계약 기록 |
| `POST /api/admin/demo/reset` | 없음 | 관리자 + 시연 모드. 공유 데이터를 초기화한 뒤 students/foundItems/claims 반환 | 화면 밖 | 시연 담당자 전용으로 기록 |

## 전송·상태 규칙

- HTTP 클라이언트는 `credentials: 'include'`와 AbortSignal을 사용한다. JSON은 Content-Type을 지정하고 FormData는 브라우저가 multipart 경계를 붙인다. 빈 검색 조건은 생략한다. S6·A2만 페이지를 사용하며 기본 page=0, size=20, 서버 허용 size=1~100이다.
- 성공은 `success/data`(변경 결과가 비면 data=null), 실패는 `success/code/message`다. ApiError는 HTTP 상태와 서버 코드·메시지를 유지한다. HTML은 `html-response`, 규격 밖의 200은 `invalid-response`, 연결 자체 실패는 `network-error`로 구분한다. API 실패 시 데모 데이터를 대신 반환하는 경로가 없다.
- 401은 LOGIN_REQUIRED, LOGIN_FAILED, SESSION_EXPIRED를 구별한다. 403은 FORBIDDEN/HANDOVER_NOT_PARTY, 404는 NOT_FOUND, 400은 LOCATION_REQUIRED 등 입력 오류다. 409는 CLAIM_DUPLICATE, CLAIM_CLOSED, CLAIM_NOT_PENDING, OWNER_ALREADY_CONFIRMED, ITEM_LOCKED, LOST_ITEM_HAS_CLAIM, LOST_ITEM_CLOSED, HANDOVER_ALREADY_READY, HANDOVER_PLACE_SET, HANDOVER_DONE 등을 원래 코드로 전달한다. 실제 화면을 연결할 때 충돌 후 서버 상태를 다시 조회한다.
- `HttpSession`의 유휴 시간은 30분이다. JSESSIONID는 HttpOnly, SameSite=Lax다. 목록·검색·상세는 로그인 후 조회한다. 학생 전용 `/api/me/**`와 당사자 전용 S10에는 관리자 세션으로 접근할 수 없다. 관리자도 습득물 상세를 읽을 수 있지만 수령 신청 생성은 학생 전용이다.
- 신고 요청은 숫자형 DB ID를 사용한다. 카탈로그 선택지의 문자열 표시 ID와 원래 숫자 ID를 함께 보존하며, 시연용 이동 건물은 서버의 demoSelectable로 고른다. 기존 폼의 `mock-seosan-*` ID는 API에 전달할 수 없다. 시각은 ISO 8601이며 오프셋을 보존한다. 사용자가 입력한 한국 현지 시각에는 +09:00을 붙인다.
- 이미지 업로드는 multipart의 `image` 필드에 JPEG·PNG, 최대 5 MiB다. 서버는 확장자·MIME·파일 시그니처를 검사하고 `/uploads/...` 경로를 돌려준다. S5 데모 검증기는 WebP도 허용한다. I5에서 업로드 선택·검증을 맞추며 학교·한비·물품 정적 WebP는 별개다.
- S4는 분실 시각 ±3일, 후보 상태·소유자·소프트 삭제 여부, 점수·동점 순서를 서버에서 판정한다. 클라이언트는 서버가 준 최대 3개 항목과 score/reasons를 보존한다. S7의 신청 가능 여부는 claimEligibility를 따른다. CLOSED 분실 신고 수정·삭제·재종료, PENDING·APPROVED 신청에 연결된 신고 삭제, 취소·거절 후 같은 물품 재신청은 서버가 제한한다.
- S10의 building은 장소가 없으면 null이다. WALK_GRAPH면 내 시간·상대 시간을 서버가 **조회자 기준**으로 구분한다. 프론트는 이름·방식·초를 보존하고 각 값을 60으로 나눈 뒤 올림한다. STRAIGHT_LINE이면 두 시간과 분 표시 값이 null이다. 양측은 같은 추천 건물을 보며 클라이언트에서 위치·거리·추천을 계산하지 않는다.
- S10의 WAITING에서 ready 재요청은 시간을 연장하지 않고, reset은 본인 준비만 해제한다. PLACE_SET은 준비 만료 뒤에도 유지된다. 이때 reset하면 양측 준비와 장소가 초기화된다. 주인은 WAITING에서도 수령완료할 수 있다. DONE 뒤에 상태 변경은 불가하며 receive는 습득자 권한 검사가 완료 여부보다 먼저다. A4에는 건물 ID·이름과 준비 만료 시각만 전달하고 양측 도보 시간이나 좌표를 추가하지 않는다.

## I1 당시 실측과 후속 확인

| 검증 대상 (2026-12-02) | 관찰 결과 |
| --- | --- |
| 실제 원격 백엔드 | 로컬 Vite를 통해 GET categories/buildings 모두 HTTP 200, application/json, success=true. 실제 브라우저에서 catalogApi와 선택지 변환을 실행했다. 카테고리는 `전자기기`, `지갑·카드`, `가방`, `의류·잡화`, `기타 물품` 5개, 건물은 17개 중 선택 가능 15개였다. 개수나 DB ID를 코드에 고정하지 않았다. |
| 실제 비로그인 접근 | GET /api/found-items → HTTP 401, JSON의 LOGIN_REQUIRED. 공유 서버 검증에는 GET만 사용했다. |
| 프론트 공개 터널 | 당시 공개 주소는 HTTP 404 및 ERR_NGROK_3200(터널 오프라인)이었다. 같은 호스트 이름으로 로컬 Vite에 보낸 홈 요청은 HTTP 200이었다. |
| 로컬 모의 서버 | Vite로 /api 및 /uploads 전달, 경로 경계, Host 교체, 쿠키 양방향 전달, 프록시 기본 비활성·대상 전환·ngrok 헤더 범위를 검사했다. JSON·multipart, 400/401/403/404/409, 502 HTML, 끊긴 업스트림, fetch 실패, 요청 취소를 구분했다. |
| 응답 변환 | 숫자 ID, null, KST/UTC, 신청 가능 상태, 매칭 순서, 신청 취소·분실 신고 변경 결과, 양측 역할·도보 시간, A4 시각, 알림 4개 응답을 모의 데이터로 확인했다. |
| 기존 데모 | Chrome 1440px·390px에서 S1~S10과 A1~A4, 분실 신고→매칭→상세→신청 미리보기, 습득 사진 미리보기, 양측 이동 가능→장소 확정→수령완료를 점검했다. 기본 데모에서 API·uploads 요청과 런타임 오류는 0건이다. |

**팀 확인 사항과 다음 단계**

1. API 명세는 도보 시간을 분 단위로 올림한다. 125초와 129초는 모두 3분이다. 시연 대본은 약 2분으로 적고 있어 I8 전에 발표 문구를 맞춰야 한다. 추천 건물·시간은 보행 그래프 데이터에 따라 바뀐다. [시연 대본](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/docs/DEMO_SCENARIO.md) · [보행 그래프 ERD](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/docs/ERD.md)
2. 명세의 일부 권한 표는 `/api/me/**`를 ‘로그인’으로 축약하지만 상세 규칙과 컨트롤러의 `@StudentOnly`는 학생만 허용한다. 분실 신고 수정·종료의 상세 응답과 성공 시 data=null인 작업은 구현을 기준으로 타입을 명시했다. 백엔드 README의 이전 직선거리 설명은 v1.9 구현에서 보행 그래프를 쓸 수 없을 때의 동작이다. [백엔드 README](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/README.md)
3. I1에서 모의 서버로 확인한 쿠키 왕복을 I2에서 실제 원격 서버와 Chrome으로 재검증했다. 실제 신규 가입, 30분 유휴 만료, 발표용 스마트폰의 쿠키 왕복은 최종 통합 테스트에 남아 있다.
4. 이후 화면별로 데모 서비스 호출을 해당 API와 서버 카탈로그로 교체한다. I5는 업로드, I8은 S10의 5초 폴링, I9는 알림 30초 조회·읽음 처리를 연결한다. 프론트엔드 공개 터널을 사용할 발표 리허설에서는 해당 터널을 켠 뒤 실제 스마트폰 접속을 다시 확인한다.
