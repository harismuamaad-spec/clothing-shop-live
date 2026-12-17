import { channelSplit } from '../lib/calculations.js';
import { formatNumber, pkr } from '../lib/format.js';

/** Shop and online store side by side, with a bar showing how revenue is shared between them. */
export function ChannelSplit({ sales }) {
    const { store, online, onlineShare } = channelSplit(sales);
    const none = !store.count && !online.count;
    const column = (label, t, tone) => (<div className="channel-col">
      <p className="channel-name"><span className={`dot dot-${tone}`} aria-hidden/>{label}</p>
      <p className="channel-money" data-testid={`channel-${tone}-revenue`}>{pkr(t.revenue)}</p>
      <p className="channel-note">{formatNumber(t.count)} sales · {formatNumber(t.items)} items · {pkr(t.profit)} profit</p>
    </div>);
    return (<div>
      <div className="grid gap-4 sm:grid-cols-2">
        {column('In-store', store, 'store')}
        {column('Online store', online, 'online')}
      </div>
      <div className="share-bar" role="img" aria-label={none ? 'No sales yet' : `Online store is ${onlineShare.toFixed(0)} percent of revenue`}>
        {!none && <><span className="share-store" style={{ width: `${100 - onlineShare}%` }}/><span className="share-online" style={{ width: `${onlineShare}%` }}/></>}
      </div>
      <p className="channel-note mt-2">{none ? 'No sales in this period.' : `Online store brings ${onlineShare.toFixed(1)}% of the revenue.`}</p>
    </div>);
}
