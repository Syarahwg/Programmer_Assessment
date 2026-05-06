import './SummaryCard.css';

function SummaryCard({ label, count }) {
  return (
    <div className="summary-card">
      <span className="summary-card__count">{count}</span>
      <span className="summary-card__label">{label}</span>
    </div>
  );
}

export default SummaryCard;
