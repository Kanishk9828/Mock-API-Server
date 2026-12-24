// Writes a response in line by line, as if it were arriving. Give it a new `key` to play again.
export default function JsonStream({ data, delay = 0 }) {
  return JSON.stringify(data, null, 2).split('\n').map((line, i) => (
    <span key={i} className="json-line" style={{ animationDelay: `${delay + Math.min(i * 35, 900)}ms` }}>{line}{'\n'}</span>
  ));
}
