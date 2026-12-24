import { Briefcase, MessageSquareQuote, Wrench } from 'lucide-react';
import { useState } from 'react';
import managerElenaImg from '../../assets/images/manager_elena_vance_1797111040931.jpg';
import mentorMarcoImg from '../../assets/images/mentor_marco_bellini_1797111039733.jpg';
import rdSofiaImg from '../../assets/images/rd_sofia_conti_1797652383822.jpg';

export type CareerCharacterRole = 'mentor' | 'manager' | 'engineer';

interface CareerPortraitProps {
  role: CareerCharacterRole;
  alt: string;
  className?: string;
}

export function CareerPortrait({ role, alt, className = 'w-24 sm:w-28' }: CareerPortraitProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const src =
    role === 'mentor'
      ? mentorMarcoImg
      : role === 'engineer'
        ? rdSofiaImg
        : managerElenaImg;
  const borderBg =
    role === 'mentor'
      ? 'border-sky-400/30 bg-gradient-to-b from-[#13253e] to-[#0a1322]'
      : role === 'engineer'
        ? 'border-teal-400/35 bg-gradient-to-b from-[#0f292a] to-[#091518]'
        : 'border-amber-400/30 bg-gradient-to-b from-[#292014] to-[#0f1420]';

  return (
    <div
      className={`relative aspect-[3/4] rounded-lg overflow-hidden shrink-0 border ${borderBg} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="eager"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top select-none"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 p-2 text-center">
          {role === 'mentor' ? (
            <MessageSquareQuote className="w-6 h-6 text-sky-300" />
          ) : role === 'engineer' ? (
            <Wrench className="w-6 h-6 text-teal-300" />
          ) : (
            <Briefcase className="w-6 h-6 text-amber-300" />
          )}
          <span className="font-display text-[10px] font-bold tracking-wider text-white/80">
            {role === 'mentor' ? 'MB' : role === 'engineer' ? 'SC' : 'EV'}
          </span>
        </div>
      )}
    </div>
  );
}
