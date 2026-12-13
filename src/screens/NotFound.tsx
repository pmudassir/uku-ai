import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="panel stack">
      <h1>Nothing here</h1>
      <p className="muted">That page doesn’t exist. It may have moved.</p>
      <Link className="btn primary" to="/">Go home</Link>
    </div>
  );
}
