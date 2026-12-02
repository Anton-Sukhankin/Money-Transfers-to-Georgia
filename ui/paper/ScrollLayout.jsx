import React from 'react';

function updateShadow({ currentTarget }) {
  currentTarget.toggleAttribute('data-scrolled', currentTarget.scrollTop > 0);
}

export function ScrollLayout({ header, children, tabIndex }) {
  return <>
    {header && <div className="paper-pinned-header">{header}</div>}
    <div className="paper-scroll-body" data-screen-scroll="" tabIndex={tabIndex} onScroll={updateShadow}>{children}</div>
  </>;
}
