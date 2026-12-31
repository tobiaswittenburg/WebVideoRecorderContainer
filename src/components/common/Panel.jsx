export function Panel({ id, title, active, children }) {
  return (
    <section id={id} className={active ? "panel" : "panel hidden"} aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`}>{title}</h2>
      {children}
    </section>
  );
}
