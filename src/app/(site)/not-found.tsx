import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="section">
      <div className="container empty">
        <div className="empty-icon">🧁</div>
        <h3>Product not found</h3>
        <p>This product does not exist.</p>
        <Link className="btn btn-primary" href="/products">Back to products</Link>
      </div>
    </section>
  );
}
