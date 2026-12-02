import { useId, useState } from 'react'
import { getFoundItemPath } from '../app/foundItemRoutes'
import { CATEGORY_LABELS } from '../data/categories'
import type { MatchDemoScenario } from '../data/demoMatches'
import type { MatchResultContent } from '../types/match'
import type { ApiMatchCandidate } from '../types/studentApi'
import { Icon } from './Icon'
import { KoreanDateTime } from './KoreanDateTime'

interface MatchCandidateCardProps {
  candidate: MatchResultContent['candidates'][number]
  rank: number
  reportId?: string
  canLinkReport?: boolean
  demoScenario?: MatchDemoScenario
}

const claimStatus: Record<ApiMatchCandidate['claimEligibility'], string> = {
  allowed: '신청 가능',
  'own-item': '본인 등록 물품',
  'already-requested': '이미 신청함',
  rejected: '거절 이력 있음',
  cancelled: '취소 이력 있음',
}

export function MatchCandidateCard({ candidate, rank, reportId, canLinkReport, demoScenario }: MatchCandidateCardProps) {
  const headingId = useId()
  const [failedImage, setFailedImage] = useState<string>()
  const { name, image, building, locationDetail, foundAt, score, reasons } = candidate
  const category = 'categoryName' in candidate ? candidate.categoryName : CATEGORY_LABELS[candidate.category]
  const eligibility = 'claimEligibility' in candidate ? claimStatus[candidate.claimEligibility.status] ?? '신청 여부 확인 불가' : undefined
  const visibleReasons = reasons?.map((reason) => typeof reason === 'string' ? reason : `${reason.label} (${reason.points}점)`)
    .filter((label) => label.trim().length > 0) ?? []
  const detailHref = demoScenario
    ? getFoundItemPath(candidate.id, { source: 'match-demo', scenario: demoScenario })
    : getFoundItemPath(candidate.id, reportId ? { source: 'match', lostReportId: reportId } : undefined)
  const claimHref = canLinkReport && reportId && 'claimEligibility' in candidate && candidate.claimEligibility.canClaim
    ? getFoundItemPath(candidate.id, { source: 'match', lostReportId: reportId, openClaim: true }) : undefined

  return (
    <article className="match-candidate" aria-labelledby={headingId}>
      <div className="match-candidate__media">
        {image && image !== failedImage
          ? <img className="match-candidate__photo" src={image} alt={`${name} 습득물 사진`} loading="lazy" onError={() => setFailedImage(image)} />
          : <span className="match-candidate__photo match-candidate__placeholder" role="img" aria-label={image ? '사진을 불러올 수 없음' : '등록된 사진 없음'}><Icon name="box" size={32} /></span>}
        <span className="match-candidate__rank">{rank}위</span>
      </div>

      <div className="match-candidate__body">
        <div className="match-candidate__heading">
          <div>
            <p className="match-candidate__category">{category}</p>
            <h3 id={headingId}>{name}</h3>
          </div>
          <p className="match-score"><span>{demoScenario ? '예시 매칭 점수' : '매칭 점수'}</span>{' '}<strong>{score}점</strong></p>
        </div>

        <dl className="match-candidate__meta">
          <div>
            <dt><Icon name="map-pin" size={16} />습득 장소</dt>
            <dd>{locationDetail ? `${building} ${locationDetail}` : building}</dd>
          </div>
          <div>
            <dt><Icon name="clock" size={16} />습득 일시</dt>
            <dd><KoreanDateTime value={foundAt} /></dd>
          </div>
        </dl>

        {visibleReasons.length > 0 && (
          <div className="match-candidate__reasons">
            <p>매칭 근거</p>
            <ul>
              {visibleReasons.map((reason, index) => <li key={`${reason}-${index}`}>{reason}</li>)}
            </ul>
          </div>
        )}
      </div>

      <div className="match-candidate__actions">
        <a className="primary-link" href={detailHref} aria-describedby={headingId}>
          상세보기 <Icon name="arrow-right" size={16} />
        </a>
        {claimHref
          ? <a className="secondary-link" href={claimHref}>수령 신청</a>
          : eligibility ? <span className="secondary-link match-candidate__claim">{eligibility}</span>
          : <button className="secondary-link match-candidate__claim" type="button" disabled>수령 신청 <span>준비 중</span></button>}
      </div>
    </article>
  )
}
