# I10 데이터베이스 및 세션 검증

2026년 12월 4일, 백엔드 `983dcf1b57bd926a02a38f293afdb8efffde1613`의 Gradle Wrapper와 별도 Spring Boot 인스턴스로 검증했다. 프론트엔드 기준은 `8bf4aa304d1d83949aff758ad7b8b8a15c83cb3c`이다.

**발표 승인 보류.** 격리 MySQL에서 같은 신청을 관리자가 승인하고 학생이 동시에 취소할 때 두 작업이 모두 성공했다. 취소된 신청에 활성 전달과 승인 알림이 남는다. 백엔드 수정 및 동일 격리 수준에서 재검증이 필요하다.

## 실행 환경

| 구분 | 실제 사용 조건 | 판정 범위 |
| --- | --- | --- |
| 원본 백엔드 테스트 | Windows, OpenJDK 21.0.11, Java 17 컴파일 대상, Gradle Wrapper 9.8.2, H2 2.3.232 MySQL 호환 모드 | 백엔드 기존 테스트 전체, H2·MockMvc 및 순수 단위 테스트 |
| 실시간 H2 | 기준 소스의 Boot JAR에 테스트용 H2 런타임만 추가, 기본 30분 세션, 한국 시간 | 실제 Tomcat HTTP 세션, 브라우저, 전달 기한 |
| 독립 MySQL | MySQL 8.4.11, InnoDB, 기본 `REPEATABLE-READ`, 루프백, 전용 컨테이너와 RAM 디스크 | 기준 DDL로 만든 빈 DB, JPA `ddl-auto=validate`, 실제 HTTP 요청과 독립 SQL 연결 |
| 공유 MySQL | 팀 승인 후 공유 서버 구성·백업·업로드 경로·테스트 식별자를 합의 | 상태 변경 검증 BLOCKED |

MySQL에서는 별도의 두 데이터베이스를 사용했다. 하나는 동시성·롤백 검증 전용, 다른 하나는 초기 시드 기준 브라우저 시연 전용이다. 전용 스키마를 처음 만들 때 기준 `db/schema.sql`에서 기존 행·테이블 삭제 구문을 제외했다. 백엔드가 빈 스키마에서 자체 시드와 보행 그래프를 채웠다. 서비스 연결 정보, 계정·쿠키·증빙·좌표·업로드 파일은 검증 산출물에서 제외했다.

이번 검증을 위해 Docker Desktop 엔진을 기동했다. 모든 시험 연결은 `127.0.0.1:19336`의 전용 컨테이너를 사용해 기존 `3306` 서비스와 분리했다. 시험 후 해당 컨테이너·RAM 데이터·임시 접속 파일을 제거했고 다른 서비스에는 종료 명령을 보내지 않았다.

## 원본 백엔드 자동화

**PASS · 143건 통과, 실패 0, 오류 0, 건너뜀 0.** 기준 소스에 대해 `.\gradlew.bat --offline --console=plain --no-daemon --init-script <격리 H2 런타임 설정> bootJar test`를 실행하고 JUnit XML의 각 `testsuite`를 집계했다.

| 테스트 클래스 | 통과 | 테스트 클래스 | 통과 |
| --- | ---: | --- | ---: |
| AuthAndPermissionTest | 12 | DemoScenarioTest | 3 |
| ClaimAndMyPageApiTest | 14 | AdminClaimApiTest | 10 |
| LostItemApiTest | 19 | FoundItemApiTest | 28 |
| HandoverApiTest | 16 | NotificationApiTest | 6 |
| PathGraphApiTest | 10 | StraightLinePlaceRecommenderTest | 7 |
| WalkingModelTest | 7 | ImageStorageTest | 3 |
| JsonDateTimeTest | 3 | KstTimeTest | 5 |

`DemoScenarioTest`는 폐기 가능한 H2에 시드 14개·신청 2개를 준비하고 8단계 정상 흐름을 검증한다. I10에서 추가한 동시 승인·취소 및 강제 실패 실험은 위 143건과 별도로 집계한다.

## 관계와 무결성

MySQL에서 `information_schema.TABLE_CONSTRAINTS`로 **12개 PK, FK 18개, UNIQUE 7개, CHECK 16개**, 모두 InnoDB임을 확인했다. 아래에서 별도 표시가 없는 PK와 필수 FK는 `NOT NULL`이다. [기준 스키마](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/db/schema.sql) · [기준 ERD](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/docs/ERD.md)

| 실제 테이블 | PK | 검증 기준이 되는 관계·제약 |
| --- | --- | --- |
| `student`, `admin` | 각각 `student_id`, `admin_id` | 학번 8자리 CHECK, 학생 전화 형식 CHECK, 두 테이블 모두 `password_hash` 60자 필수 |
| `category`, `building` | `category_id`, `building_id` | 카테고리명 고유, 건물 코드와 건물명 각각 고유, 건물 좌표는 쌍으로 저장 |
| `lost_item` | `lost_item_id` | 학생·카테고리·분실 건물 FK, 분실 일시 및 상태 필수, OPEN/CLOSED |
| `found_item` | `found_item_id` | 습득자·카테고리·습득 건물 FK, `image_path` 필수, 소프트 삭제 시각은 선택, 상태 4종 CHECK |
| `claim_request` | `claim_id` | 신청자와 습득물 FK, 두 열의 조합 UNIQUE, 증빙 필수, 연결 분실 신고 FK는 선택·삭제 시 NULL, 처리 관리자 FK 선택 |
| `handover` | `handover_id` | `claim_id` 필수 FK·UNIQUE, 추천 건물 FK 선택, PLACE_SET이면 건물이 있어야 함 |
| `notification` | `notification_id` | 수신 학생 FK, 유형 7종 CHECK, 메시지와 읽음 여부 필수, link 종류·ID 선택 |
| `path_node`, `path_edge` | `node_id`, `edge_id` | 노드 코드 UNIQUE, 출입구에 건물 FK 필수, 교차점은 NULL, 노드 쌍 UNIQUE, 자기 연결 금지 |
| `walk_time` | `(from_node_id, to_building_id)` | 두 열 모두 FK, 삭제 전파, 소요 시간 0 이상 |

`handover.claim_id`의 UNIQUE는 **신청마다 전달 최대 1건**을 보장한다. **습득물마다 승인자 1명**과 신청·물품·전달 간 상태 일치는 트랜잭션 검증의 대상이다.

발표용 MySQL에서 그래프를 직접 집계했다. 노드 30개, 간선 35개, 출입구가 있는 추천 건물 15개, `walk_time` 450행(30 × 15)이었고 음수 소요 시간과 중복 노드·건물 쌍은 각각 0건이었다.

## 실제 가입·인증

| 절차 | 격리 MySQL 결과 |
| --- | --- |
| 필수값 누락 / 임의 생성한 합성 학번 등록 / 동일 학번 반복 | PASS · HTTP 400 / 201 / 409 `STUDENT_ID_DUPLICATE` |
| 저장된 학생 및 비밀번호 | PASS · 별도 SQL 연결로 학생 1행, BCrypt 식별부와 길이 60 확인. 저장값은 출력하지 않았다. |
| 새 학생으로 로그인·세션 조회·로그아웃 | PASS · 같은 세션 쿠키로 `GET /api/auth/me`가 해당 학생을 반환. 로그아웃 후 보호 자원 401 |

390px Chrome과 격리 H2로 가입 폼도 직접 검증했다. 필수값을 비우면 POST 없이 학번에 포커스가 갔다. 유효한 신규 가입은 201, 동일 학번은 409와 항목별 오류 안내가 표시됐다. 새 계정으로 로그인해 마이페이지를 새로고침한 뒤 학생 정보가 유지됐고, 로그아웃 후 보호 화면에서 로그인을 요구했다.

## InnoDB 상태 전이 및 잠금

| 시나리오 | 결과 | 확인한 DB 상태 |
| --- | --- | --- |
| 다른 두 학생이 한 물품에 신청, 동일 학생 재신청 | PASS | 서로 다른 신청 ID 2건, CLAIM_REQUESTED. 중복은 `CLAIM_DUPLICATE` |
| 대기 신청 2개 중 하나 취소, 마지막 건 거절 | PASS | 남은 신청이 있으면 CLAIM_REQUESTED. 마지막 건 처리 후 STORED. CANCELLED·REJECTED 이력 보존, 양쪽 재신청 제한 |
| 마지막 대기 1건 취소 | PASS | STORED 복귀 |
| 두 관리자 세션이 서로 다른 신청을 동시 승인 | PASS | HTTP 200/409, APPROVED·REJECTED 각 1, 전달 1, 정상 알림 합계 3 |
| 관리자 승인과 학생 취소가 같은 신청에서 경쟁 | **FAIL** | 독립 사례 3건에서 양쪽 HTTP 200. 신청 CANCELLED, 습득물 AWAITING_PICKUP, 연결된 WAITING 전달 1건, 승인 관련 알림 2건 |
| 두 당사자 동시 이동 가능 | PASS | 200/200, PLACE_SET 1개, 학군단(ROTC), 주인 125초·습득자 129초. HANDOVER_READY 2건, 장소 확정 알림 수신자별 1건 |
| 주인이 수령완료를 동시에 두 번 요청 | PASS | 200/409, DONE·COMPLETED·CLAIMED, HANDOVER_DONE 1건 |
| DB 행 잠금 독립 확인 | PASS | 두 SQL 연결로 각각 `found_item`과 `handover`의 동일 행을 잠금 조회. `performance_schema.data_lock_waits`에서 RECORD 대기 확인 후 선행 COMMIT 시 후속 조회 진행 |

별도의 초기 MySQL 스키마에서 Chrome 시연 8단계를 마친 뒤 SELECT로 교차 확인했다. 에어팟 프로의 주인 행을 조인하면 물품 CLAIMED, 신청 COMPLETED, 전달 DONE, 연결 분실 신고 CLOSED였다. 다른 학생의 신청은 REJECTED였고 이 신청에 연결된 전달 행이 없었다. 알림 테이블을 유형별 집계한 결과 초기 이력까지 포함해 7종 모두 존재했다.

**백엔드 협의 사항.** `AdminClaimService.approve`와 `ClaimService.cancel`은 습득물 ID를 먼저 일반 조회하고 습득물 행에 쓰기 잠금을 취한 뒤 신청을 일반 조회한다. InnoDB의 반복 읽기 스냅샷 때문에 대기 이후에도 오래된 신청 상태를 읽을 가능성이 있다. 이는 코드·격리 수준에 기반한 원인 추정이다. 데이터 모순과 두 성공 응답은 별도 SQL·HTTP로 관측했다. 신청 상태 판정을 잠금 이후의 현재 값에 결합하는 방안을 검토하고, 동일 상태에서 한 작업만 성공하며 실패한 작업의 알림이 남지 않는지를 재검증해야 한다. H2 기존 동시성 테스트는 **두 관리자 간 승인**을 검증한다. [관리자 처리](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/admin/AdminClaimService.java) · [학생 취소 처리](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/claim/ClaimService.java)

수정본의 합격 기준은 다음 두 경우다. 취소가 먼저 확정되면 CANCELLED·STORED, 전달 0건, 승인 관련 알림 0건이어야 한다. 승인이 먼저 확정되면 APPROVED·AWAITING_PICKUP·WAITING, 전달 1건이어야 하며 취소 시도는 성공으로 응답하지 않아야 한다. 각 경우 마지막 커밋 이후 독립 SQL 연결로 신청·습득물·전달·알림을 함께 확인한다. 이 기준은 대기 신청이 1건인 시험 물품에 적용한다.

## 강제 예외와 롤백

폐기용 MySQL의 DB 트리거로 실제 SQL 수행 중 예외를 주입했다. 애플리케이션 응답 뒤 별도 연결로 각 상태와 전체 알림 개수의 전후 차를 읽었다. 트리거를 제거하고 정상 흐름을 이어서 확인했다.

| 실패 지점 | HTTP | 실패 후 상태 및 알림 | 결과 |
| --- | ---: | --- | --- |
| 승인 흐름 마지막 HANDOVER_STARTED 알림 INSERT | 500 | 신청 2건 모두 PENDING, 습득물 CLAIM_REQUESTED, 연결 분실 신고 OPEN, 전달 0건, 전체 알림 증가 0 | PASS |
| 수령완료 흐름의 전달 행 DONE 갱신 | 500 | 전달 WAITING, 주인 신청 APPROVED·다른 학생 REJECTED, 습득물 AWAITING_PICKUP, 전체 알림 증가 0 | PASS |
| 임시 장애 제거 후 장소를 정하지 않고 직접 수령 | 200 | 전달 DONE, 신청 COMPLETED, 습득물 CLAIMED | PASS |

`NotificationService.notify`의 `Propagation.MANDATORY` 및 업무 서비스의 `@Transactional`을 코드로 확인했다. 두 강제 실패의 PASS는 실제 DB 오류 후 상태·알림의 롤백을 조회한 결과이다.

## 세션 유휴 시간 및 전달 기한

기준 `application.yml`의 세션 기본값은 30분이다. 격리 Tomcat의 기본 설정과 실제 시계로 12월 4일 01:36:47~02:06:58(한국 시간), **1,811초**를 계측했다. 같은 학생 계정으로 독립된 세션 쿠키 세 개를 발급했다.

| 기본 30분 설정에서 수행한 요청 | 실제 경과 후 결과 |
| --- | --- |
| 로그인 이후 업무 요청 0회 | PASS · 다음 `GET /api/auth/me`에 401 `SESSION_EXPIRED` |
| 알림 미확인 수를 30초마다 60회 조회 | PASS · 전체 조회 성공, 마지막 `GET /api/auth/me` 200 |
| 실제 전달 상세를 5초마다 361회 조회 | PASS · 전체 조회 성공, 마지막 `GET /api/auth/me` 200 |
| WAITING에서 습득자만 이동 가능 → 기한 내 중복 요청 → 30분 경과 → 재등록 | PASS · 중복은 409이고 기존 만료 시각 유지. 1,811초 후 WAITING, 습득자 이동 가능 false. 재등록 후 true 및 새 만료 시각 |

운영 정책에서 사용자 조작을 기준으로 할지, 자동 조회를 HTTP 활동으로 인정할지, 별도의 최대 세션 유지 시간을 둘지는 팀 협의 사항이다.

**Chrome 실제 만료 복구 PASS.** 별도 세션으로 마이페이지를 연 상태에서 01:54:23부터 Chrome 네트워크를 오프라인으로 1,811초 유지했다. 이 기간 업무 서버 응답은 0건이었다. 온라인 복귀 후 키보드 입력 시 실제 401 `SESSION_EXPIRED`가 도착했고 만료 안내와 함께 이전 학생 프로필이 사라졌다. 이후 32.3초 동안 업무 요청 0건, 다른 학생으로 재로그인 후 원래 `/my?tab=claims` 복귀 및 이전 학생 정보 제거를 확인했다. 같은 프로필의 다른 탭에서 로그아웃하자 기존 탭도 로그인 요구 화면으로 바뀌었다.

Chrome의 CDP 탭 동결만 적용한 대조 시도에서는 30분 동안 업무 요청 240회가 관측됐다. 무요청 조건이 충족되지 않아 이 시도는 세션 만료 판정에서 제외했다.

H2 원본 `HandoverApiTest`의 주입 가능한 테스트 시계로 WAITING 만료·좌표 제거·재등록, PLACE_SET 30분 이후 추천 건물 유지, 다시 정하기, 추천 없는 직접 전달, 완료 이후 추가 변경 제한이 PASS했다. 보행 그래프 연결이 없을 때 사용하는 직선거리 계산 테스트 7건도 PASS했다.
