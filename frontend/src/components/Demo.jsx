import { useState } from 'react';
import Route from './Route';
import JsonStream from './JsonStream';
import Wire from './Wire';

const EXAMPLES = {
  order: [{ orderId: 'ORD-2041' }, { orderId: 'ORD-2041', customer: 'Asha Verma', items: [{ product: 'Desk lamp', quantity: 2, price: 1249 }], totalAmount: 2498, status: 'shipped' }],
  user: [{ userId: 'USR-3317' }, { userId: 'USR-3317', name: 'Leo Martin', email: 'leo.martin@example.com', city: 'Lisbon', verified: true, joinedAt: '2026-08-14' }],
  payment: [{ paymentId: 'PAY-9052' }, { paymentId: 'PAY-9052', amount: 2498, currency: 'INR', method: 'card', status: 'captured', refunded: false }],
};

// What the product does, before signing up. The answers are fixed examples, nothing is sent.
export default function Demo() {
  const [name, setName] = useState('order');
  const [run, setRun] = useState(1);
  const [request, response] = EXAMPLES[name];
  const play = (next) => { setName(next); setRun(run + 1); };

  return (
    <section aria-label="Example" className="dots flex items-center border-t border-gray-800 bg-[#0f0f10] px-4 py-12 lg:border-t-0 lg:border-l lg:px-12 xl:px-20">
      <div className="w-full max-w-xl">
        <div className="mb-4 flex gap-1">
          {Object.keys(EXAMPLES).map((key) => (
            <button key={key} type="button" aria-pressed={key === name} onClick={() => play(key)}
              className={`h-11 rounded-lg px-3 font-mono text-[13px] transition-colors lg:h-9 ${key === name ? 'bg-gray-800 text-white' : 'text-gray-400 hover:text-white'}`}>/{key}</button>
          ))}
        </div>
        <div className="overflow-hidden rounded-2xl border border-gray-800 bg-gray-900">
          <div className="flex items-center justify-between gap-4 border-b border-gray-800 px-5 py-3">
            <Route project="shop" endpoint={name} />
            <button type="button" onClick={() => play(name)} className="h-11 shrink-0 rounded-lg border border-gray-700 px-3 text-[13px] text-gray-200 transition-colors hover:bg-gray-800 lg:h-8">Send again</button>
          </div>
          <pre className="overflow-x-auto px-5 py-4 font-mono text-[13px] leading-6 text-gray-400">{JSON.stringify(request, null, 2)}</pre>
          <div className="border-y border-gray-800 px-5 py-3"><Wire run={run} /></div>
          <pre key={run} className="min-h-[332px] overflow-x-auto px-5 py-4 font-mono text-[13px] leading-6 text-gray-200">
            <span className="json-line text-accent" style={{ animationDelay: '700ms' }}>200 OK{'\n'}</span>
            <JsonStream data={response} delay={760} />
          </pre>
        </div>
      </div>
    </section>
  );
}
