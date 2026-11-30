import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { COLLEGE_INFO } from '../../constants/collegeInfo';

const CollegeLogo = ({ size = 'md', showText = true }) => {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'lg'
      ? 'w-16 h-16'
      : size === 'sm'
      ? 'w-8 h-8'
      : 'w-11 h-11';

  return (
    <div className="flex items-center gap-3">
      {!imgError ? (
        <img
          src="/logo.png"
          alt={COLLEGE_INFO.name}
          onError={() => setImgError(true)}
          className={`${dims} rounded-full object-cover border-2 border-amber-500 bg-white shrink-0`}
        />
      ) : (
        <div
          className={`${dims} rounded-full bg-blue-950 border-2 border-amber-500 flex items-center justify-center text-amber-400 shrink-0`}
        >
          <GraduationCap size={size === 'lg' ? 30 : 20} />
        </div>
      )}

      {showText && (
        <div>
          <p className="text-sm sm:text-base font-extrabold tracking-wide text-blue-950 uppercase">
            {COLLEGE_INFO.name}
          </p>
          <p className="text-[11px] text-slate-600">{COLLEGE_INFO.address}</p>
        </div>
      )}
    </div>
  );
};

export default CollegeLogo;