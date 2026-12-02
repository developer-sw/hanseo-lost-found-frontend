import { Hanbi } from '../components/Hanbi'
import { Icon } from '../components/Icon'
import { LostReportForm } from '../components/LostReportForm'
import { useReadQuery } from '../hooks/useReadQuery'
import { readLostReportCatalog } from '../services/lostReports'
import type { ApiCreatedLostItem } from '../types/studentApi'
import '../styles/report.css'

export function LostReportPage({ onCreated }: { onCreated?: (result: ApiCreatedLostItem) => void }) {
  const { result, retry } = useReadQuery(readLostReportCatalog, Boolean(onCreated))

  return (
    <main className="site-container report-page" id="main-content">
      <div className="report-intro">
        <div className="report-intro__copy">
          <h1>분실물 신고</h1>
          <p>잃어버린 물건의 정보를 입력해 주세요. 비슷한 습득물이 등록되어 있다면 찾아드릴게요!</p>
        </div>
        <Hanbi className="report-mascot" compact />
      </div>
      <div className="report-card">
        <p className="report-demo-notice" id="lost-report-notice">
          <Icon name="info" size={19} />
          {onCreated
            ? <span>신고는 작성자만 확인할 수 있습니다. 등록하면 유사한 습득물을 최대 3건 보여 드립니다.</span>
            : <span><strong>데모 모드</strong>에서는 입력 내용을 확인할 수 있습니다. 신고 정보는 서버에 저장되지 않습니다.</span>}
        </p>
        {!onCreated ? <LostReportForm />
          : result.status === 'ready' ? <LostReportForm registration={{ catalog: result.data, onCreated }} />
          : result.status === 'error' ? (
            <div className="report-feedback" role="status">
              카테고리와 건물 목록을 불러오지 못했습니다. <button type="button" className="secondary-link" onClick={retry}>목록 다시 시도</button>
            </div>
          ) : <p className="report-feedback" role="status">카테고리와 건물 목록을 불러오는 중입니다.</p>}
      </div>
    </main>
  )
}
