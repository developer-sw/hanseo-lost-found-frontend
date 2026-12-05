# 백엔드 팀원에게 보낼 메시지

아래는 v1.9 오류를 발견했을 때의 전달 내용이다. 수정·재검증 결과는 [I10-2 병합본 검증](i10-2-final-verification.md)에 기록했다.

I10 검증에서 같은 수령 신청의 관리자 승인과 학생 취소가 동시에 성공하는 문제를 발견했어요. 기준 백엔드는 `983dcf1`이고, 격리 MySQL 8.4.11(InnoDB, `REPEATABLE-READ`)에서 3/3회 재현됐어요.

관리자 `POST /api/admin/claims/{id}/approve`와 신청자 `PATCH /api/claims/{id}/cancel`이 모두 200을 반환했어요. 최종 신청은 `CANCELLED`인데 물품은 `AWAITING_PICKUP`이고, `WAITING` 전달 1건과 승인 관련 알림 2건이 남았어요.

`AdminClaimService.approve`와 `ClaimService.cancel`에서 물품을 잠근 뒤 신청 상태를 일반 조회하고 있어요. 잠금 전 조회가 만든 MySQL 스냅샷을 재사용하는지 확인 부탁해요. 승인 우선·취소 우선 모두 한 요청만 200, 뒤 요청은 409 `CLAIM_NOT_PENDING`이어야 해요. 수정한 뒤 같은 격리 수준의 MySQL에서 신청·물품·전달·알림의 최종 상태도 함께 확인해 주세요. 재현 방법, 코드 위치, 추가 회귀 기준은 함께 보낸 상세 요청문에 정리했어요.
