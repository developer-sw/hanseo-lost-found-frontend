import { useState } from 'react'
import { getFoundItemPath } from '../app/foundItemRoutes'
import { CATEGORY_LABELS, formatRegisteredAt } from '../data/foundItems'
import type { FoundItem } from '../types/foundItem'
import type { ApiFoundItemCardView } from '../utils/studentApiAdapters'
import { ADMIN_ITEM_STATUSES } from '../data/adminItemStatuses'
import { Icon } from './Icon'
import { KoreanDateTime } from './KoreanDateTime'
import '../styles/home-sections.css'

export function FoundItemCard({ item, href, showFoundAt = false }: {
  item: FoundItem | ApiFoundItemCardView
  href?: string
  showFoundAt?: boolean
}) {
  const { id, name, building, locationDetail, foundAt, image } = item
  const [failedImage, setFailedImage] = useState<string>()
  const isApiItem = 'categoryName' in item
  const location = locationDetail ? `${building} ${locationDetail}` : building

  return (
    <a className="found-item-card" href={href ?? getFoundItemPath(id)}>
      {image && failedImage !== image
        ? <img className="found-item-card__image" src={image} alt="" loading="lazy" onError={() => setFailedImage(image)} />
        : <span className="found-item-card__image found-item-card__placeholder" role="img" aria-label="사진 없음"><Icon name="box" size={28} /></span>}
      <div className="found-item-card__body">
        {isApiItem ? (
          <div className="found-item-card__labels">
            <span className="found-item-card__category">{item.categoryName}</span>
            <span className="found-item-card__status">{ADMIN_ITEM_STATUSES.find(({ status }) => status === item.status)?.label}</span>
          </div>
        ) : <span className="found-item-card__category">{CATEGORY_LABELS[item.category]}</span>}
        <h3>{name}</h3>
        <div className="found-item-card__meta">
          <Icon name="map-pin" size={16} />
          <span>{location}</span>
        </div>
        <div className="found-item-card__meta">
          <Icon name="clock" size={16} />
          {showFoundAt || isApiItem ? (
            <span><span className={isApiItem ? undefined : 'sr-only'}>습득 일시 </span><KoreanDateTime value={foundAt} /></span>
          ) : <time dateTime={item.registeredAt}>{formatRegisteredAt(item.registeredAt)}</time>}
        </div>
      </div>
    </a>
  )
}
