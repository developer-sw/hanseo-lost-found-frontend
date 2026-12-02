# I1 · API v1.9 연동 기록

2026-12-02에 프론트엔드 `main`의 `8b2ae381b9`와 백엔드 `main`의 `983dcf1b57`를 확인했다. 백엔드 명세의 메서드·경로 45개를 Spring 컨트롤러 및 프론트엔드 서비스와 대조했다. 기존 화면용 요청 41개는 메서드와 경로가 모두 일치한다. 추가된 4개는 화면 밖에서 사용하는 운영·시연 관리 API다. [프론트엔드 기준 커밋](https://github.com/developer-sw/hanseo-lost-found-frontend/commit/8b2ae381b9cf4c457e4b1512b6e5389d7b7c73a0) · [백엔드 명세](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md) · [백엔드 소스](https://github.com/benerd03/HS-Lost-Find-Back/tree/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound)

## 개발 프록시

프로젝트 루트의 `.env.local`에 아래 값 중 한 구성을 적용하고 `npm run dev`를 다시 실행한다. `.env.local`은 Git 제외 대상이다.

| 환경 | ENABLE_DEV_API_PROXY | DEV_API_PROXY_TARGET | VITE_API_BASE_URL |
| --- | --- | --- | --- |
| 독립 데모 (기본) | `false` | 생략 | 빈 값 |
| 팀원 노트북의 Spring Boot | `true` | `https://urgency-shininess-those.ngrok-free.dev` | 빈 값 |
| 발표용 같은 노트북 | `true` | `http://localhost:8080` (기본 대상) | 빈 값 |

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

## 실측과 후속 확인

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
3. I2는 가입 입력 규칙(학번 8자리, 비밀번호 8~64자 영문·숫자, 이름 최대 30자, 학과 최대 50자, 전화번호 010-0000-0000), 로그인·세션 복원·로그아웃·만료와 역할별 진입을 실제 계정으로 검증한다. 원격/동일 노트북 프록시에서 실제 Set-Cookie 발급·재전송·삭제를 확인한다. 이번 쿠키 왕복 검증은 모의 서버로 진행했다.
4. 이후 화면별로 데모 서비스 호출을 해당 API와 서버 카탈로그로 교체한다. I5는 업로드, I8은 S10의 5초 폴링, I9는 알림 30초 조회·읽음 처리를 연결한다. 프론트엔드 공개 터널을 사용할 발표 리허설에서는 해당 터널을 켠 뒤 실제 스마트폰 접속을 다시 확인한다.
