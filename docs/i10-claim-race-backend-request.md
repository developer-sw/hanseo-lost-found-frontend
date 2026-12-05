# I10 백엔드 수정 요청 · 관리자 승인과 학생 취소가 동시에 성공하는 문제

이 문서는 최초 I10에서 팀에 전달한 v1.9 오류의 실측과 당시 수정 요구를 기록한다. 이후 v1.10에서 수정했고 병합본의 격리 MySQL 재검증을 통과했다. [병합본 결과](i10-2-final-verification.md)

백엔드에서 동일한 수령 신청을 관리자가 승인하고 신청자가 취소하는 요청이 겹칠 때, 한 작업만 성공하도록 수정해 주세요. 격리 MySQL에서 두 요청 모두 HTTP 200이 반환됐고, 신청이 `CANCELLED`로 끝났는데도 물품은 `AWAITING_PICKUP`이고 활성 전달과 승인 알림이 남았습니다. **독립 사례 3/3에서 재현됐습니다.** 아래 합격 기준을 실제 MySQL에서 검증한 뒤 결과를 공유해 주세요.

- 백엔드 `983dcf1b57bd926a02a38f293afdb8efffde1613`, 프론트엔드 `8bf4aa304d1d83949aff758ad7b8b8a15c83cb3c`, API v1.9. [백엔드 명세](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md#L590) · [프론트엔드 기준 커밋](https://github.com/developer-sw/hanseo-lost-found-frontend/commit/8bf4aa304d1d83949aff758ad7b8b8a15c83cb3c)
- 기존 정상 시연 8개는 H2와 MySQL 각각 통과했습니다. 프론트엔드 63/63, 백엔드 143/143, 실제 MySQL 강제 롤백 2/2도 통과했습니다. 이번 실패는 이 결과들과 별도로 관측됐습니다. [I10 종합 검증](i10-verification.md) · [I10 DB 실측](i10-database.md#innodb-상태-전이-및-잠금) · [API 대조표](i10-api.md)

## 실측과 응답 계약

| 항목 | 확인한 내용 |
| --- | --- |
| DB | 격리 MySQL **8.4.11**, InnoDB, 기본 `REPEATABLE-READ`. 루프백 전용 컨테이너에 기준 DDL을 적용했습니다. 애플리케이션은 JPA `ddl-auto=validate`를 사용했습니다. |
| 실행 환경 | Windows에서 기준 소스의 Spring Boot **3.5.16** Boot JAR를 별도 인스턴스로 실행했습니다. 빌드 환경은 OpenJDK **21.0.11**, Java **17** 컴파일 대상, Gradle Wrapper **9.8.2**입니다. |
| 경합 전 재현 기준 | 습득자가 등록하고 다른 학생이 신청한 물품. 습득물 `CLAIM_REQUESTED`, 대상 신청 `PENDING`. 최소 재현은 대기 신청 1건으로 준비합니다. 승인·취소에 따른 새 전달 및 승인 알림을 비교할 수 있게 시작 상태를 기록합니다. |
| 요청 및 권한 | 관리자 세션은 `POST /api/admin/claims/{claimId}/approve`, 해당 신청을 낸 학생 세션은 `PATCH /api/claims/{claimId}/cancel`을 같은 ID로 호출합니다. 두 API 모두 컨트롤러가 본문을 받지 않습니다. 본문 없이 호출하거나 기존 프론트처럼 JSON `{}`를 보낼 수 있습니다. |
| 실측 | 관리자 승인 **200**, 학생 취소 **200**. 두 요청 종료 후 별도 SQL 연결에서 대상 신청 `CANCELLED`, 습득물 `AWAITING_PICKUP`, 대상 신청에 연결된 `WAITING` 전달 **1건**, 승인 관련 알림 **2건 증가**를 확인했습니다. |
| 확인 불가 | 각 실행의 원본 HTTP 본문, 정확한 요청 시각·스레드 순서·트랜잭션 순서, 원래 사용한 스크립트와 SQL 문자열·결과 원문, 실제 시험 ID·연결 분실 신고 유무 및 실행별 알림 행 세부값은 보존된 자료에서 확인할 수 없습니다. 아래 본문과 SQL은 구현 및 스키마로 확인한 형식입니다. |

성공 응답은 `{ "success": true, "data": … }`입니다. 대상 신청이 유일한 대기 신청이고 연결 분실 신고가 없는 새 재현 데이터의 응답 예시는 다음과 같습니다. ID는 설명용입니다.

```text
approve HTTP 200
{"success":true,"data":{"claimId":101,"claimStatus":"APPROVED","itemStatus":"AWAITING_PICKUP","rejectedClaimIds":[],"handover":{"handoverId":201,"status":"WAITING"},"closedLostItemId":null}}

cancel HTTP 200
{"success":true,"data":{"claimId":101,"status":"CANCELLED"}}
```

기준 코드에서 승인 관련 두 알림은 신청자에게 `CLAIM_APPROVED`, 습득자에게 `HANDOVER_STARTED`를 생성하며 둘 다 `HANDOVER` 종류의 링크로 같은 전달 ID를 사용합니다. 다른 대기 신청이 있으면 정상 승인에서 각각 `CLAIM_REJECTED`가 추가됩니다. [승인·거절 컨트롤러](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/admin/AdminController.java#L69-L78) · [취소 컨트롤러](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/claim/ClaimController.java#L20-L36) · [승인 DTO](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/admin/AdminResponses.java#L73-L83) · [응답 래퍼](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/common/api/ApiResponse.java#L7) · [알림 생성](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/admin/AdminClaimService.java#L72-L96)

## 병합본의 회귀 검증 기준

수정 전 격리 MySQL의 결과는 위 실측표에 기록했다. 수정 후에는 같은 신청에 두 작업이 들어오면 한 요청만 성공해야 한다. 별도 DB 연결에서 신청·습득물·전달·알림이 성공한 작업과 일치하는지 확인한다. 백엔드 전용 테스트 17건과 병합본의 실행 결과는 [I10-1 수정 검증](i10-1-mysql-concurrency.md)과 [I10-2 최종 검증](i10-2-final-verification.md)에 있다.

### 전후 확인 SQL

다음은 기준 DDL의 실제 열을 사용한 **재검용 SELECT**입니다. 전후 각각 새 조회 트랜잭션으로 실행합니다. `@found_item_id`는 방금 준비한 물품, `@notification_floor`는 신청 생성이 끝난 뒤 경합 직전 `MAX(notification_id)`입니다. 수신자는 링크별 신청자·습득자와 일치하는지를 확인하고 보고서에는 계정 값 대신 역할만 남깁니다. 마지막 쿼리는 전용 스키마에서 한 시나리오씩 실행할 때 쓸 수 있습니다.

```sql
SELECT VERSION(), @@SESSION.transaction_isolation;

SELECT f.found_item_id, f.status AS item_status,
       c.claim_id, c.approval_status AS claim_status,
       c.processed_at, c.cancelled_at,
       h.handover_id, h.status AS handover_status,
       l.status AS lost_item_status
FROM found_item f
LEFT JOIN claim_request c ON c.found_item_id = f.found_item_id
LEFT JOIN handover h ON h.claim_id = c.claim_id
LEFT JOIN lost_item l ON l.lost_item_id = c.lost_item_id
WHERE f.found_item_id = @found_item_id
ORDER BY c.claim_id;

SELECT COALESCE(MAX(notification_id), 0) AS notification_floor
FROM notification;

SELECT type, link_kind, link_id, COUNT(*) AS added
FROM notification
WHERE notification_id > @notification_floor
  AND type IN ('CLAIM_APPROVED', 'HANDOVER_STARTED', 'CLAIM_REJECTED')
GROUP BY type, link_kind, link_id
ORDER BY type, link_id;
```

알림은 전달 행과 조인한 결과만 보지 말고 신규 행 자체도 확인해, 실패 요청이 남긴 알림을 놓치지 않도록 합니다. 기존 I10에서 두 독립 SQL 연결이 `found_item` 및 `handover`의 같은 행에서 각각 `RECORD` 대기했다가 선행 커밋 후 진행하는 것을 확인했습니다. 경합 세 사례 각각의 잠금 대기 원본 트레이스는 확인 불가입니다. [I10 행 잠금 실측](i10-database.md#innodb-상태-전이-및-잠금) · [스키마](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/db/schema.sql#L131-L205)

## 기대 결과 및 오류 우선순위

| 먼저 확정된 작업 | 두 HTTP 응답 | 커밋 후 상태 |
| --- | --- | --- |
| 관리자 승인 | 승인 **200**, 신청자 취소 **409 `CLAIM_NOT_PENDING`** | 대상 `APPROVED`, 물품 `AWAITING_PICKUP`, `WAITING` 전달 1건. 신청자·습득자에게 승인 관련 알림 각각 1건. 나머지 `PENDING` 자동 거절과 해당 알림, 연결된 `OPEN` 분실 신고 종료는 기존 규칙을 따릅니다. |
| 신청자 취소 | 취소 **200**, 같은 신청 승인 **409 `CLAIM_NOT_PENDING`** | 대상 `CANCELLED`. 다른 대기 신청 0건이면 물품 `STORED`, 남아 있으면 `CLAIM_REQUESTED`. 대상 신청의 전달 및 승인 알림 0건. 연결 분실 신고가 있었다면 취소만으로 닫히지 않습니다. |

두 번째 행의 승인 오류는 **물품 주인이 아직 없는 경우**입니다. 별도 요청으로 이미 주인이 확정된 물품이라면 승인 서비스는 `OWNER_ALREADY_CONFIRMED`(409)를 대상 신청 상태 검사보다 먼저 반환합니다. 신청자 본인 확인 실패는 `FORBIDDEN`(403), 신청 또는 대상 물품을 찾을 수 없으면 `NOT_FOUND`(404)입니다. `CLAIM_NOT_PENDING`과 `OWNER_ALREADY_CONFIRMED`는 서로 다른 상태를 구분하는 기존 계약입니다. [API v1.9 오류 코드](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md#L72-L90) · [API v1.9 승인 규칙](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/API_SPEC.md#L590-L604) · [ErrorCode](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/common/error/ErrorCode.java#L35-L40)

## 기준 코드에서 확인한 사실

아래 Java 파일 경로는 `src/main/java/kr/ac/hanseo/lostfound/` 기준입니다.

| 위치 | 확인 내용 |
| --- | --- |
| `admin/AdminClaimService.java` · `approve` 60–96, `reject` 100–113, `lockItemOf`·`reloadPending` 117–130 | 각 공개 작업은 `@Transactional`. ID 일반 조회 → 습득물 행 쓰기 잠금 → 신청 일반 조회 순서입니다. 승인에서 확정 여부와 나머지 대기 신청도 일반 쿼리로 읽습니다. 성공 경로는 대상 승인, 다른 신청 거절, 물품 변경, 전달 저장, 연결 신고 종료, 알림 저장을 한 트랜잭션에서 수행합니다. [코드](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/admin/AdminClaimService.java#L60-L130) |
| `claim/ClaimService.java` · `cancel` 71–92 | 같은 순서로 잠그고 신청자 본인과 `PENDING`을 검사합니다. 취소 뒤 `flush()`하고 남은 대기 신청을 일반 쿼리로 확인합니다. 물품이 `CLAIM_REQUESTED`이고 남은 대기 신청이 없을 때만 `STORED`로 되돌립니다. [코드](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/claim/ClaimService.java#L70-L93) |
| `founditem/FoundItemRepository.java` · `findByIdForUpdate` 20–26 | `PESSIMISTIC_WRITE`로 습득물 행을 잠급니다. 일반 조회로 얻은 신청 ID나 신청 상태의 일관 읽기 스냅샷까지 갱신하는 동작은 이 메서드에 없습니다. [코드](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/founditem/FoundItemRepository.java#L20-L26) |
| `claim/ClaimRequestRepository.java` · 33–35, 53–58, 85–92 | `findFoundItemIdOf`는 스칼라 ID 프로젝션입니다. 상속된 `findById`, `existsByFoundItemAndStatus`, `findOtherPending`에 잠금이 없습니다. `ClaimRequest`를 ID 조회에서 미리 관리 상태로 올리지 않으므로 이 경로만으로 JPA 1차 캐시가 원인이라고 볼 근거는 없습니다. [Repository](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/claim/ClaimRequestRepository.java#L33-L92) |
| `claim/ClaimRequest.java` · `approve`·`reject`·`cancel` 90–106 | 상태와 시각을 변경하는 메서드입니다. 엔티티에 `@Version`이 없으며 기존 상태 검사는 서비스에 있습니다. [엔티티](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/claim/ClaimRequest.java#L25-L106) |
| `notification/NotificationService.java` · `notify` 25–28 | `Propagation.MANDATORY`로 호출자의 업무 트랜잭션에서 알림을 저장합니다. `handover.claim_id`의 UNIQUE는 같은 신청당 전달 1건을 보장합니다. 다른 신청까지 포함한 물품당 단일 주인과 `CANCELLED` 신청에 연결된 전달 금지는 서비스 상태 전이에서 보장해야 합니다. [알림](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/main/java/kr/ac/hanseo/lostfound/notification/NotificationService.java#L25-L28) · [DDL](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/db/schema.sql#L131-L185) |

### 원인 가설과 수정 방향

가장 유력한 가설은 **InnoDB 반복 읽기의 스냅샷 재사용**입니다. 잠금 전 `findFoundItemIdOf`의 일반 읽기가 스냅샷을 만들 수 있습니다. 취소 요청이 승인 커밋을 기다렸다가 습득물 잠금을 얻으면 습득물은 최신 `AWAITING_PICKUP`인데, 뒤이은 신청 일반 조회는 앞선 스냅샷의 `PENDING`을 읽을 수 있습니다. 그러면 취소가 상태를 덮어쓰고, `CLAIM_REQUESTED`에서만 작동하는 물품 복귀 분기는 건너뜁니다. 이는 실측 조합을 설명하는 **소스 기반 가설**입니다. 원본 트레이스가 없으므로 실제 발생 순서와 읽은 스냅샷은 격리 MySQL에서 실행 순서·SQL로 검증해 주세요. [MySQL 8.4 일관 읽기](https://dev.mysql.com/doc/refman/8.4/en/innodb-consistent-read.html) · [잠금 읽기](https://dev.mysql.com/doc/refman/8.4/en/innodb-locking-reads.html)

우선 고려할 방법은 물품 행 → 신청 행 순서를 유지하고, 잠금 이후 업무 판단에 필요한 신청 상태를 **현재 읽기**로 가져오는 것입니다. 대상 신청뿐 아니라 승인된 신청의 존재, 자동 거절 대상, 취소·거절 뒤 남은 대기 신청도 같은 기준으로 확인해 주세요. 잠금 조회로 관리 엔티티가 이미 올라온 경우에는 실제 값으로 갱신되는지 확인합니다. JPA의 `clear()`나 `flush()`만으로 MySQL 스냅샷이 새로 생기지는 않습니다. 조건부 UPDATE를 사용한다면 `PENDING` 전이가 실제 1행에 적용된 경우에만 부수 변경과 알림을 진행하고, 같은 트랜잭션의 다른 상태 판정과 변경된 엔티티 동기화도 검증해 주세요. 승인·거절·취소가 같은 순서를 따르는지 SQL과 대기 기록으로 확인합니다. 기존 트랜잭션 경계와 API의 409 계약을 유지하고, 최종 합격은 기본 반복 읽기의 MySQL에서 판단합니다.

## 수정 후 통과 기준

| 시나리오 | 반드시 확인할 결과 |
| --- | --- |
| 승인 우선 / 취소 우선 | 양 순서를 각각 강제로 재현합니다. 매번 **200 한 건 + 409 한 건**이어야 합니다. 새 레코드로 반복해 두 응답, 타깃 행, 물품 행, 전달과 알림을 대조합니다. |
| 서로 다른 두 관리자, 같은 물품의 서로 다른 신청 동시 승인 | 한 명만 `APPROVED`, 다른 신청은 `REJECTED`, 정상 승인 200과 `OWNER_ALREADY_CONFIRMED` 409, 해당 물품의 전달 1건. 승자·습득자·거절된 신청자에게 각각 해당 알림 1건. 같은 신청을 승인 버튼으로 다시 제출해도 전달과 알림 건수가 유지됩니다. |
| 관리자 거절과 신청자 취소 경합 | 양 순서 각각 200 한 건과 `CLAIM_NOT_PENDING` 409 한 건. 거절 우선은 `REJECTED` 및 거절 알림 1건, 취소 우선은 `CANCELLED` 및 거절 알림 0건. 두 경우 모두 전달과 승인 알림은 0건입니다. |
| 다른 대기 신청이 있을 때 취소 | 취소한 행만 `CANCELLED`, 다른 신청은 `PENDING`, 물품은 `CLAIM_REQUESTED`. 마지막 대기 신청까지 취소하면 `STORED`. 서로 다른 두 신청을 동시에 취소하는 경우도 마지막 커밋 뒤 같은 결과여야 합니다. |
| 취소한 신청이 다른 신청의 자동 거절 후보에 포함되던 경우 | 취소가 먼저 성공한 행은 다른 신청의 승인 이후에도 `CANCELLED`를 유지하고 해당 행의 거절 알림이 생기지 않습니다. 반대 순서에서는 자동 거절이 유지되고 뒤늦은 취소는 409입니다. |
| 강제 롤백 | 기존 I10의 두 지점을 폐기 DB에서 재검합니다. 승인 중 마지막 `HANDOVER_STARTED` INSERT 실패 뒤 두 신청 `PENDING`, 물품 `CLAIM_REQUESTED`, 연결 신고 `OPEN`, 전달·추가 알림 0건. 수령완료 중 전달의 `DONE` 갱신이 실패하면 `WAITING`·`APPROVED`·`AWAITING_PICKUP`과 기존 알림을 유지합니다. [기존 강제 롤백 실측](i10-database.md#강제-예외와-롤백) |
| 정상 발표 흐름과 기존 테스트 | 자동 매칭, 복합 검색, 복수 신청, 주인 확정·신규 전달 발견, 상대 이동 가능 동기화, 장소 추천, 수령 완료, 학생의 관리자 접근 차단을 기존 순서로 확인합니다. `AdminClaimApiTest`의 기존 동시 승인 테스트와 백엔드 전체 테스트도 실행합니다. [기존 테스트](https://github.com/benerd03/HS-Lost-Find-Back/blob/983dcf1b57bd926a02a38f293afdb8efffde1613/src/test/java/kr/ac/hanseo/lostfound/admin/AdminClaimApiTest.java#L186-L205) · [발표 가이드](i10-rehearsal.md) |

수정 결과에는 백엔드 커밋, 실제 MySQL 버전·격리 수준, 각 순서의 실행 횟수, HTTP 상태·오류 코드, 전후 DB 상태와 알림 유형·건수를 첨부해 주세요. H2 결과는 보조 검증으로 기록합니다. 실제 MySQL을 실행하지 못했다면 그 항목은 미검증으로 남겨 주세요. 연결 정보, 비밀번호, 세션 쿠키, 학번·이름, 소유 증빙은 기록에서 제외해 주세요.
