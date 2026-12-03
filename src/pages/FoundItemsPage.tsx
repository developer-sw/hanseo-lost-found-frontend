import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { foundSearchHref, getFoundItemPath, getFoundSearchParams, toFoundSearchQuery } from '../app/foundItemRoutes'
import { useHandovers } from '../hooks/useHandover'
import { useReadQuery } from '../hooks/useReadQuery'
import { catalogApi } from '../services/catalog'
import { liveAuth } from '../services/config'
import { readFoundItems } from '../services/foundItems'
import { FoundItemCard } from '../components/FoundItemCard'
import { Icon } from '../components/Icon'
import { CATEGORY_LABELS, foundItems } from '../data/foundItems'

const buildings = [...new Set(foundItems.map(({ building }) => building))]

export function FoundItemsPage({ params }: { params: URLSearchParams }) {
  return liveAuth ? <ApiFoundItems initialParams={params} /> : <DemoFoundItems params={params} />
}

function DemoFoundItems({ params }: { params: URLSearchParams }) {
  const search = getFoundSearchParams(params)
  const keyword = search.get('q') ?? ''
  const category = search.get('category') ?? ''
  const building = search.get('building') ?? ''
  const results = foundItems.filter((item) =>
    (!category || category === item.category) &&
    (!building || building === item.building) &&
    (!keyword || item.name.toLocaleLowerCase('ko').includes(keyword.toLocaleLowerCase('ko'))),
  )

  return (
    <main className="site-container inner-page" id="main-content">
      <h1>습득물 찾기</h1>
      <p className="page-intro">예시 습득물 목록에서 물품명, 건물, 카테고리로 검색해 보세요.</p>
      <form id="filters" className="found-filters page-panel" action="/found" method="get" role="search" aria-label="습득물 상세 검색">
        <label>
          물품명·키워드
          <input name="q" type="search" defaultValue={keyword} placeholder="예: 에어팟" />
        </label>
        <label>
          건물
          <select name="building" defaultValue={building}>
            <option value="">전체 건물</option>
            {buildings.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>
          카테고리
          <select name="category" defaultValue={category}>
            <option value="">전체 카테고리</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button className="primary-link" type="submit"><Icon name="search" size={18} />검색</button>
      </form>
      <section className="search-results" aria-labelledby="results-title">
        <h2 id="results-title">습득물 {results.length}건</h2>
        {results.length ? (
          <ul className="search-results-grid">
            {results.map((item) => (
              <li key={item.id}>
                <FoundItemCard item={item} href={getFoundItemPath(item.id, { source: 'search', params: search })} showFoundAt />
              </li>
            ))}
          </ul>
        ) : (
          <div className="page-panel">
            <p>조건에 맞는 습득물이 없습니다. 검색어 또는 필터를 바꿔 보세요.</p>
            <a className="secondary-link" href="/found">검색 조건 초기화</a>
          </div>
        )}
      </section>
    </main>
  )
}

async function readFilters(signal: AbortSignal) {
  const [buildings, categories] = await Promise.all([catalogApi.listBuildings(signal), catalogApi.listCategories(signal)])
  return { buildings, categories }
}

function ApiFoundItems({ initialParams }: { initialParams: URLSearchParams }) {
  const [queryString, setQueryString] = useState(() => getFoundSearchParams(initialParams).toString())
  const search = new URLSearchParams(queryString)
  const query = toFoundSearchQuery(search)
  const filters = useReadQuery(readFilters)
  const load = useCallback((signal: AbortSignal) => readFoundItems.list(toFoundSearchQuery(new URLSearchParams(queryString)), signal), [queryString])
  const { view } = useHandovers()
  const list = useReadQuery(load, true, undefined, view.activityRevision)

  useEffect(() => {
    function restoreQuery() {
      setQueryString(getFoundSearchParams(new URLSearchParams(window.location.search)).toString())
    }
    window.addEventListener('popstate', restoreQuery)
    return () => window.removeEventListener('popstate', restoreQuery)
  }, [])

  function navigate(next: URLSearchParams) {
    const params = getFoundSearchParams(next)
    const nextQuery = params.toString()
    if (nextQuery === queryString) return
    window.history.pushState(null, '', foundSearchHref(params))
    setQueryString(nextQuery)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = new URLSearchParams()
    for (const key of ['q', 'building', 'category']) {
      const value = String(form.get(key) ?? search.get(key) ?? '').trim()
      if (value) next.set(key, value)
    }
    const size = search.get('size')
    if (size) next.set('size', size)
    navigate(next)
  }

  function changePage(page: number) {
    const next = new URLSearchParams(search)
    next.set('page', String(page))
    navigate(next)
    document.getElementById('results-title')?.scrollIntoView({ block: 'start' })
  }

  const catalog = filters.result.status === 'ready' ? filters.result.data : undefined
  const data = list.result.status === 'ready' ? list.result.data : undefined
  const pageCount = data ? Math.max(1, Math.ceil(data.totalCount / data.size)) : 1

  return (
    <main className="site-container inner-page" id="main-content">
      <h1>습득물 찾기</h1>
      <p className="page-intro">물품명, 건물, 카테고리로 검색해 보세요.</p>
      <form key={queryString} id="filters" className="found-filters page-panel" onSubmit={submit} role="search" aria-label="습득물 상세 검색">
        <label>물품명·키워드<input name="q" type="search" defaultValue={query.keyword} placeholder="예: 에어팟" /></label>
        <label>
          건물
          <select name="building" defaultValue={query.buildingId ?? ''} key={catalog ? 'ready' : 'loading'} disabled={!catalog}>
            <option value="">전체 건물</option>
            {query.buildingId && !catalog?.buildings.some(({ buildingId }) => buildingId === query.buildingId) && <option value={query.buildingId}>건물 {query.buildingId}</option>}
            {catalog?.buildings.map(({ buildingId, name }) => <option key={buildingId} value={buildingId}>{name}</option>)}
          </select>
        </label>
        <label>
          카테고리
          <select name="category" defaultValue={query.categoryId ?? ''} key={catalog ? 'ready' : 'loading'} disabled={!catalog}>
            <option value="">전체 카테고리</option>
            {query.categoryId && !catalog?.categories.some(({ categoryId }) => categoryId === query.categoryId) && <option value={query.categoryId}>카테고리 {query.categoryId}</option>}
            {catalog?.categories.map(({ categoryId, name }) => <option key={categoryId} value={categoryId}>{name}</option>)}
          </select>
        </label>
        <div className="found-search-actions">
          <button className="primary-link" type="submit"><Icon name="search" size={18} />검색</button>
          <button className="secondary-link" type="button" onClick={(event) => {
            event.currentTarget.form?.reset()
            navigate(new URLSearchParams())
          }}>초기화</button>
        </div>
        {filters.result.status === 'loading' && <p className="found-filter-notice" role="status">검색 필터를 불러오는 중입니다.</p>}
        {filters.result.status === 'error' && (
          <div className="found-filter-notice" role="status">
            검색 필터를 불러오지 못했습니다. <button type="button" className="secondary-link" onClick={filters.retry}>필터 다시 시도</button>
          </div>
        )}
      </form>
      <section className="search-results" aria-labelledby="results-title" aria-busy={list.result.status === 'loading'}>
        <h2 id="results-title" aria-live="polite">{data ? `습득물 ${data.totalCount}건` : '검색 결과'}</h2>
        {list.result.status === 'loading' && <p role="status">습득물을 불러오는 중입니다.</p>}
        {list.result.status === 'error' && <div className="page-panel" role="status">
          <p>습득물 목록을 불러오지 못했습니다.</p>
          <button type="button" className="secondary-link" onClick={list.retry}>목록 다시 시도</button>
        </div>}
        {data && (data.items.length > 0 ? (
          <ul className="search-results-grid">
            {data.items.map(item => <li key={item.id}><FoundItemCard item={item} href={getFoundItemPath(item.id, { source: 'search', params: search })} /></li>)}
          </ul>
        ) : (
          <div className="page-panel">
            <p>{data.totalCount ? '이 페이지에 표시할 습득물이 없습니다.' : '조건에 맞는 습득물이 없습니다. 검색어 또는 필터를 바꿔 보세요.'}</p>
            {data.totalCount && data.page >= pageCount
              ? <button type="button" className="secondary-link" onClick={() => changePage(pageCount - 1)}>마지막 페이지로</button>
              : <button type="button" className="secondary-link" onClick={() => navigate(new URLSearchParams())}>검색 조건 초기화</button>}
          </div>
        ))}
        {data && pageCount > 1 && data.page < pageCount && (
          <nav className="found-pagination" aria-label="습득물 검색 결과 페이지">
            <button type="button" className="secondary-link" disabled={data.page === 0} onClick={() => changePage(data.page - 1)}>이전</button>
            <span>{data.page + 1} / {pageCount} 페이지</span>
            <button type="button" className="secondary-link" disabled={data.page + 1 >= pageCount} onClick={() => changePage(data.page + 1)}>다음</button>
          </nav>
        )}
      </section>
    </main>
  )
}
