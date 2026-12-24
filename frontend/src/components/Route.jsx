// How MockVerse writes an endpoint everywhere: the method, the path, and what comes back
export default function Route({ project, endpoint, status, className = '' }) {
  return (
    <code className={`flex min-w-0 items-baseline gap-2 font-mono text-[13px] leading-5 ${className}`}>
      <span className="text-gray-500">POST</span>
      <span className="truncate text-gray-200">{project ? <span className="text-gray-500">/{project}</span> : null}/{endpoint}</span>
      {status && <span className={status < 400 ? 'text-accent' : 'text-red-400'}>{status}</span>}
    </code>
  );
}
