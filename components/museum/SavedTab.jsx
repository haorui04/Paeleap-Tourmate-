"use client";
import { GlossyButton, GlossyCard } from './ui/Glossy.jsx';
import { exhibitLink } from '../../lib/museum-guide.js';
import styles from './SavedTab.module.css';
export default function SavedTab({ halls, hallStatus, onRetryCatalogue, bookmarks, language }) {
  const zh = language === 'zh';
  const saved = new Set(bookmarks.ids);
  const exhibits = halls.flatMap(hall => (hall.artifacts || [])
    .filter(artifact => saved.has(artifact.id))
    .map(artifact => ({ artifact, hall })));
  const loadError = bookmarks.status === 'error' || (saved.size > 0 && hallStatus === 'error');
  const loading = bookmarks.status === 'loading' || (saved.size > 0 && hallStatus === 'loading');

  return <div className={styles.space}><GlossyCard className={styles.empty}>
    {loadError ? <>
      <p role="alert">{zh ? '无法加载收藏展品。' : 'Could not load saved exhibits.'}</p>
      <GlossyButton className={styles.retry} onClick={bookmarks.status === 'error' ? bookmarks.retry : onRetryCatalogue}>
        {zh ? '重试' : 'Try again'}
      </GlossyButton>
    </> : loading ? <p role="status">{zh ? '正在加载收藏展品…' : 'Loading saved exhibits…'}</p>
      : exhibits.length ? <>
        <h1 className={styles.title}>{zh ? '收藏展品' : 'Saved exhibits'}</h1>
        <ul className={styles.exhibits}>
          {exhibits.map(({ artifact, hall }) => <li key={artifact.id}>
            <a href={exhibitLink(artifact.id)}>
              <span>{artifact.name[language] || artifact.name.en}</span>
              <small>{hall.name[language] || hall.name.en}</small>
              <span className={styles.arrow} aria-hidden="true">↗</span>
            </a>
          </li>)}
        </ul>
      </> : <p>{zh ? '暂无收藏展品' : 'No Saved Artifacts'}</p>}
  </GlossyCard></div>;
}
