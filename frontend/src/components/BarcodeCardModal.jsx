import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

export default function BarcodeCardModal({ person, onClose }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!person?.code || !svgRef.current) return;
    try {
      JsBarcode(svgRef.current, String(person.code), {
        format: 'CODE128',
        width: 2,
        height: 48,
        displayValue: true,
        fontSize: 12,
        margin: 4,
      });
    } catch (err) {
      console.error('Barcode render error:', err);
    }
  }, [person]);

  if (!person) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between border-b pb-3 mb-4 print:hidden">
          <h3 className="font-bold text-slate-800">Printable Barcode ID Card</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-slate-500 hover:text-slate-800"
          >
            ✕ Close
          </button>
        </div>

        <div className="rounded-lg border-2 border-slate-800 bg-white p-4 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-900">
            Crown College of Sciences
          </p>
          <p className="text-[11px] text-slate-500 mb-3">Rahimabad, Swat</p>

          <p className="text-base font-bold text-slate-900">{person.fullName}</p>
          <p className="text-xs font-medium text-slate-600 uppercase mt-0.5">
            {person.role} {person.subtitle ? `• ${person.subtitle}` : ''}
          </p>

          <div className="mt-3 flex justify-center overflow-x-auto">
            <svg ref={svgRef} />
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Print Card
          </button>
        </div>
      </div>
    </div>
  );
}