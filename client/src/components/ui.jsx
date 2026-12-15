import { Link } from 'react-router-dom';
import { STATUS_LABEL } from '../lib/format.js';

export const Spinner = () => <div className="spinner" role="status" aria-label="Loading" />;

export const PageLoader = () => <div className="center-pad"><Spinner /></div>;

export const ErrorBox = ({ children }) => (children ? <div className="alert alert-error" role="alert">{children}</div> : null);

export const Notice = ({ children }) => (children ? <div className="alert alert-info">{children}</div> : null);

export const Badge = ({ value }) => <span className={`badge badge-${value}`}>{STATUS_LABEL[value] || value}</span>;

export const Empty = ({ title, text, to, cta }) => (
  <div className="empty">
    <h3>{title}</h3>
    {text && <p>{text}</p>}
    {to && <Link className="btn" to={to}>{cta}</Link>}
  </div>
);

export const Field = ({ label, children, hint }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);
