import Header from "@/app/components/Header";

// Shown instantly while the history page loads.
export default function Loading() {
  return (
    <>
      <Header active="history" />
      <main className="page">
        <div className="syncbar on" aria-hidden />
        <section className="panel skeleton" aria-busy="true">
          <span className="sk sk-title" />
          <span className="sk sk-row" />
        </section>
        <section className="panel skeleton">
          <span className="sk sk-row" />
          <span className="sk sk-row" />
          <span className="sk sk-row" />
        </section>
      </main>
    </>
  );
}
