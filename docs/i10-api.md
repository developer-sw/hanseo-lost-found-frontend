# I10 API v1.9 화면 연동 대조표

**명세 45개와 Spring 컨트롤러의 메서드·경로 45개가 일치한다. 학생·관리자 화면이 사용하는 업무 API는 41개다.** 나머지는 보행 그래프 운영 3개와 시연 초기화 1개다. 이는 소스 계약 검토 결과다. 실행 결과와 환경은 I10 통합 검증 기록을 따른다.

프론트엔드 `8bf4aa3`의 `src/services`에서 메서드와 경로를 추출해 백엔드 `983dcf1`의 컨트롤러 매핑과 대조했다. 경로 변수 이름은 `{id}`로 통일하고 쿼리는 본 경로와 분리했다. 각 서비스의 호출 화면과 서버 DTO·인터셉터·업무 권한도 확인했다. 아래 요청은 모두 `/api` 기준이며, 응답 열은 성공 래퍼의 `data`다. [API 명세](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md) · [Spring 컨트롤러·서비스](https://github.com/benerd03/HS-Lost-Find-Back/tree/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound)

## 인증·기준 목록 6개

| 메서드·경로 | 사용 화면·권한 | 요청 → 응답 |
| --- | --- | --- |
| `POST /auth/signup` | S1 공개, 학생 가입 | `studentId, password, name, department, phone` → 201 `studentId` |
| `POST /auth/login` | S1 공개 | `role, loginId, password` → 세션 쿠키 및 `role, loginId, name, department` |
| `POST /auth/logout` | 계정 메뉴, 로그인 | 빈 본문 또는 `{}` → 세션 해제, `null` |
| `GET /auth/me` | 새로고침 및 역할 복원, 로그인 | → 로그인 사용자와 역할 |
| `GET /categories` | 홈·검색·신고·편집, 공개 | → `[{categoryId, name}]` |
| `GET /buildings` | 검색·신고·편집·S10, 공개 | → `[{buildingId, name, demoSelectable}]`, 위치 좌표 제외 |

## 습득물과 분실 신고 11개

`습득 폼`은 multipart의 `itemName, categoryId, buildingId, foundAt`와 선택 필드 `locationDetail, description`을 뜻한다. 이미지는 별도 파트 `image`다. `분실 폼`은 JSON이며 같은 공통 필드와 `lostAt`을 보낸다. 물품명·상세 위치는 각 100자, 설명은 1,000자까지다. ‘기타’ 건물도 신고할 수 있다.

| 메서드·경로 | 사용 화면·권한 | 요청 → 응답 |
| --- | --- | --- |
| `POST /found-items` | S5 학생 | 습득 폼 + 필수 JPEG/PNG(최대 5,242,880바이트) → 201 `foundItemId` |
| `GET /found-items` | S2·S6 로그인 | 선택 쿼리 `keyword, buildingId, categoryId, page, size` → `{items,page,size,totalCount}`. 홈은 `size=3` |
| `GET /found-items/{id}` | S7 로그인, S9 편집 전 조회 | → 목록 필드 및 `categoryId, buildingId, description, createdAt, isMine, myClaimStatus, claimEligibility` |
| `PUT /found-items/{id}` | S9 본인의 STORED 습득 신고 | 습득 폼 + 교체할 때만 `image` → `null` |
| `DELETE /found-items/{id}` | S9 본인의 STORED 습득 신고 | → 소프트 삭제, `null` |
| `POST /lost-items` | S3 학생 | 분실 폼 → 201 `{lostItemId,matches}`, S4로 이동 |
| `GET /lost-items/{id}` | S4 요약·S9 본인 | → `lostItemId, itemName, categoryId, categoryName, buildingId, buildingName, lostAt, locationDetail, description, status, createdAt` |
| `PUT /lost-items/{id}` | S9 본인의 OPEN 신고 | 분실 폼 → 갱신한 분실 신고 상세 |
| `DELETE /lost-items/{id}` | S9 본인의 OPEN 신고 | → `null`. 연결된 PENDING·APPROVED가 있으면 409 |
| `GET /lost-items/{id}/matches` | S4·S9 신고자 본인 | → `{matches}`. CLOSED에서도 조회 가능 |
| `PATCH /lost-items/{id}/close` | S9 본인의 OPEN 신고 | `{}` → CLOSED 상세, 기존 신청은 유지 |

습득 목록 항목은 `foundItemId, itemName, categoryName, buildingName, locationDetail, foundAt, imageUrl, status`다. 키워드는 이름·설명 부분 일치로 검색하고 건물·카테고리 조건과 AND 결합한다. 서버가 삭제·수령완료 물품을 제외하고 등록 시각·ID 내림차순으로 정렬한다. 카드에 표기하는 ‘습득’ 날짜는 `foundAt`이다. S6·A2 페이지는 0부터 시작하며 기본 20건, 최대 100건이다.

S4는 본인 습득물과 신청 마감 물품을 제외한 분실 시각 ±3일 내 후보 중 0점 초과, 최대 3건을 받는다. 서버 정렬은 점수 내림차순, 시각 차 오름차순, 습득물 ID 내림차순이다. 각 항목의 `score`와 `reasons[{code,label,points}]`를 그대로 표시한다. 신청 버튼은 서버 `claimEligibility`와 현재 역할로 결정한다.

## 수령 신청·내 활동 6개

| 메서드·경로 | 사용 화면·권한 | 요청 → 응답 |
| --- | --- | --- |
| `POST /found-items/{id}/claims` | S4·S7의 S8, 학생 | `ownershipEvidence`(필수, 1,000자 이내), 선택 `lostItemId` → 201 `claimId, status=PENDING`. 연결 신고는 본인의 OPEN만 허용 |
| `PATCH /claims/{id}/cancel` | S9 본인의 PENDING 신청 | `{}` → `claimId, status=CANCELLED`, 이력 유지 |
| `GET /me/summary` | S2·S9 학생 | → `lostItemCount, foundItemCount, claimCount, activeHandoverId`. 진행 중인 건의 서버 집계 |
| `GET /me/lost-items` | S9·S8 학생 | 선택 쿼리 `status` → 본인의 분실 신고 상세 배열. S8에서는 OPEN 선택 |
| `GET /me/found-items` | S9 학생 | → 본인 습득물 배열. 목록 필드 + `claimCount, handoverId` |
| `GET /me/claims` | S9 학생 | → `[{claimId,status,requestedAt,foundItem:{foundItemId,itemName,imageUrl},handoverId}]` |

S9 습득 목록의 등록 시각·편집용 건물/카테고리 ID, 신청 목록의 증빙·카테고리·연결 분실 신고·물품 삭제 여부는 응답에 없다. 편집에는 권한 있는 상세를 조회한다. 집계 조회와 목록 조회의 실패는 따로 취급한다.

## 학생 전달·알림 9개

| 메서드·경로 | 사용 화면·권한 | 요청 → 응답 |
| --- | --- | --- |
| `GET /me/handovers` | 학생 공통 패널과 S2·S9 | → 당사자의 활성 전달 상세 배열. DONE 제외 |
| `GET /handovers/{id}` | S10 두 당사자 | → 전달 상세. DONE 이력도 조회 가능 |
| `POST /handovers/{id}/ready` | S10 두 당사자, WAITING | `{lat,lng}` 또는 서버 시연 모드의 `{buildingId}` → 전달 상세 |
| `POST /handovers/{id}/reset` | S10 두 당사자 | `{}` → WAITING은 본인 준비 해제, PLACE_SET은 양측 준비와 장소 초기화. 결과는 전달 상세 |
| `POST /handovers/{id}/receive` | S10 확정 주인 | `{}` → DONE 전달 상세. 장소 확정 전 직접 받았을 때도 가능 |
| `GET /me/notifications` | 종·전체 알림, 학생 | → 최근 30건 `[{notificationId,type,message,isRead,createdAt,link}]`. 링크는 `{kind,id}` 또는 `null` |
| `GET /me/notifications/unread-count` | 종·전체 알림, 학생 | → `unreadCount`. 전체 이력 기준 |
| `PATCH /me/notifications/{id}/read` | 학생 본인의 알림 | `{}` → 읽음 처리한 알림 1건 |
| `PATCH /me/notifications/read-all` | 종·전체 알림, 학생 | `{}` → `updatedCount`. 처리 후 목록과 서버 미확인 수 재조회 |

전달 상세에는 `handoverId, status, myRole, serverNow, claimId, claimStatus, item`, 양측 `Ready/ReadyUntil`, `building, placeSetAt, completedAt`가 있다. `building`은 확정 전 null이다. 확정 후 `buildingId, name, method, myWalkSeconds, otherWalkSeconds`를 전달한다. 각 학생이 보는 ‘내/상대’ 값은 서로 뒤바뀐다. `STRAIGHT_LINE`은 두 시간이 null이다. 학생 응답에 상대 좌표·연락처는 없다.

## 관리자 업무 9개

아래의 모든 경로에 관리자 세션이 필요하다. A4는 상태 조회를 제공하며 실제 수령완료 버튼은 주인의 S10에 있다.

| 메서드·경로 | 사용 화면 | 요청 → 응답 |
| --- | --- | --- |
| `GET /admin/summary` | A1·A2 | → `{counts:{STORED,CLAIM_REQUESTED,AWAITING_PICKUP,CLAIMED},total}` |
| `GET /admin/found-items` | A2 | 선택 `status,page,size` → 페이지. 습득 요약 + `createdAt,claimCount`(모든 신청 상태) |
| `GET /admin/found-items/{id}` | A2 상세 | → A2 목록 필드 + `description,finder:{studentId,name}` |
| `GET /admin/claims` | A3 대기열 | 선택 `claimStatus,foundItemId` → 물품별 `[{item,handoverId,claims}]`. 기본은 PENDING을 포함하는 묶음 |
| `GET /admin/found-items/{id}/claims` | A2→A3, 개별 물품 이력 | → 단일 신청 묶음. 신청자, 증빙, 연결 신고, 상태, 처리·신청 시각 포함 |
| `POST /admin/claims/{id}/approve` | A3 주인 확정 | `{}` → `claimId,claimStatus,itemStatus,rejectedClaimIds,handover,closedLostItemId` |
| `POST /admin/claims/{id}/reject` | A3 개별 거절 | 선택 `reason`(255자 이내) → `claimId,claimStatus,itemStatus` |
| `GET /admin/handovers` | A4 목록 | 선택 `status,from,to` → `{summary:{ongoing,placeSet,done},items}`. 날짜 범위는 승인일 양끝 포함 |
| `GET /admin/handovers/{id}` | A4 상세 | → `handoverId,status,item,claim,finderName,ownerName,building`, 양측 준비 기한·장소 확정·완료 시각 |

## 화면 밖 운영 4개

| 메서드·경로 | 권한·사용자 화면에서 호출하지 않는 이유 | 요청 → 응답 |
| --- | --- | --- |
| `GET /admin/path-graph` | 관리자, 운영 점검 | → `nodeCount,edgeCount,candidateBuildingCount,computedAt,unreachableNodes,buildingsWithoutEntrance` |
| `POST /admin/path-graph/rebuild` | 관리자, 운영용 CSV 교체·재계산 | 서버 `data/`의 CSV → 그래프 상태 |
| `GET /admin/path-graph/route` | 관리자, 경로 실측·보정 | 필수 `fromNode,toBuilding` 코드 → `{seconds,nodes}` |
| `POST /admin/demo/reset` | 관리자 + 시연 모드, 시연 데이터 초기화 | → `{students,foundItems,claims}`. 지정한 DB에 영향을 주는 운영 작업 |

## 변환과 오류

- `apiRequest`가 `success/data` 또는 `success/code/message`를 해석하고 쿠키를 동봉한다. JSON과 multipart를 나눠 전송한다. 공개 목록을 제외한 업무 조회는 캐시하지 않으며 계정 교체 시 이전 요청을 취소한다. HTML 터널 경고·오프라인 응답은 정상 데이터로 변환할 수 없다. [공통 클라이언트](../src/services/apiClient.ts)
- 학생용 변환은 화면의 문자열 ID를 요청의 숫자 ID로, `ownershipProof`를 `ownershipEvidence`로 변환한다. 날짜는 오프셋이 있으면 보존하고, 오프셋 없는 API 현지 시각은 한국 시각으로 해석한다. S9·S10·알림과 관리자 데이터는 각각 별도 변환기를 쓴다. [학생·신고 변환](../src/utils/studentApiAdapters.ts) · [내 활동·알림 변환](../src/utils/activityApiAdapters.ts) · [관리자 변환](../src/utils/adminApiAdapters.ts)

| HTTP | 업무에서 구분하는 대표 코드와 처리 |
| --- | --- |
| 400 | `VALIDATION_FAILED, IMAGE_REQUIRED, IMAGE_INVALID, FUTURE_DATE, LOST_ITEM_INVALID, LOCATION_REQUIRED`. 필드, 사진, 위치, 연결 신고를 확인한다. |
| 401 | `LOGIN_FAILED`는 로그인 입력 오류다. `LOGIN_REQUIRED`는 새 로그인, `SESSION_EXPIRED`는 만료된 사용자 상태 정리와 재인증으로 이어진다. |
| 403·404 | `FORBIDDEN, HANDOVER_NOT_PARTY`와 `NOT_FOUND`를 구분한다. 남의 전달·알림·신고 데이터를 유지하거나 표시하지 않는다. |
| 409 | `STUDENT_ID_DUPLICATE, ITEM_LOCKED, CLAIM_OWN_ITEM, CLAIM_DUPLICATE, CLAIM_CLOSED, CLAIM_NOT_PENDING, OWNER_ALREADY_CONFIRMED, LOST_ITEM_CLOSED, LOST_ITEM_HAS_CLAIM, HANDOVER_ALREADY_READY, HANDOVER_PLACE_SET, HANDOVER_DONE`. 상태 충돌은 최신 서버 값을 조회한다. |
| 405·413·500·503·네트워크 | 서버 코드에 `METHOD_NOT_ALLOWED, INTERNAL_ERROR`가 있다. 413·503 등 프록시/전송 오류는 업무 코드 없이 올 수 있다. 변경 결과가 불분명하면 본인 목록·상세를 GET으로 확인한다. |

## 기획·명세와 실제 구현의 차이

- 최초 기획의 학생 10개·관리자 4개 화면, 본인 분실 신고 보호, 관리자 주인 확정, 당사자 직접 전달·주인만 완료하는 흐름을 유지한다. 이후 알림 테이블과 보행 그래프 3개 테이블이 추가되어 MySQL DDL은 12개 테이블이다. 학생–물품 중복 신청은 `claim_request(student_id,found_item_id)` UNIQUE, 신청–전달은 `handover(claim_id)` UNIQUE로 제한한다. 운영 DDL에는 PK·FK·NOT NULL·CHECK가 있으며 H2에서 JPA가 만든 스키마와 구분한다. [ERD 변경 이력](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/docs/ERD.md) · [MySQL 실제 DDL](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/db/schema.sql)
- 명세의 화면별 표에 ‘로그인’으로 표기한 `/me/**`는 상세 설명과 실제 `@StudentOnly`에 따라 학생만 사용할 수 있다. 관리자 업무는 별도 `/admin/**` 권한 검사를 거친다.
- v1.9는 캠퍼스 보행 시간으로 양쪽 중 더 오래 걸리는 시간을 최소화하며, 동점이면 두 시간의 합, 건물 ID 순으로 결정한다. 그래프 대체 경로는 명세의 SQL 예시와 달리 서버의 `StraightLinePlaceRecommender`가 Java에서 구면거리로 계산한다. 화면 계약은 `STRAIGHT_LINE`이고 도보 시간은 null이다. 기준 그래프의 125·129초는 발표 화면에서 양쪽 모두 **약 3분**이다. 백엔드 시연 대본의 ‘약 2분’은 팀 수정 대상이다. [직선거리 구현](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/pathgraph/StraightLinePlaceRecommender.java) · [발표용 클릭 순서](i10-rehearsal.md)
