// The request going out and the response coming back. Change `run` to play it again.
export default function Wire({ run, waiting, ok = true }) {
  return (
    <div className="flex items-center gap-3 font-mono text-[13px] leading-5 text-gray-500" aria-hidden="true">
      <span>your app</span>
      <span className={`wire ${waiting ? 'wire-wait' : ''}`}>
        {(run > 0 || waiting) && <i key={`${run}${waiting}`} className={ok ? 'bg-accent' : 'bg-red-400'} />}
      </span>
      <span>mock</span>
    </div>
  );
}
