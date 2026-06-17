import type { ReactNode } from 'react';
import SportVlaanderenLogo from '../logo/logo-SportVlaanderen.png';
import VoetbalVlaanderenLogo from '../logo/logo-voetbalvlaanderen.png';
import VoetbalVlaanderenLogo2 from '../logo/logo_voetbalvlaanderen-1.png';

export function AuthFormShell({
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className='h-screen overflow-hidden flex flex-col bg-surface-container-low text-on-surface font-body text-body'>
      {/* TopNavBar */}
      <header className='bg-surface w-full flex items-center gap-4 px-margin-page py-0 shrink-0 border-b border-outline-variant'>
        <img
          src={SportVlaanderenLogo}
          alt='Sport Vlaanderen'
          className='h-[5rem] w-auto object-contain'
        />
        <div className='w-px h-8 bg-outline-variant'></div>
        <img
          src={VoetbalVlaanderenLogo2}
          alt='Voetbal Vlaanderen'
          className='h-7 w-auto object-contain'
        />
      </header>

      {/* Main Content Area */}
      <main className='flex-1 min-h-0 overflow-y-auto flex items-start justify-center px-4 pt-6 pb-8'>
        <div className='max-w-md w-full bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant p-6 relative overflow-hidden'>
          {/* Decorative element */}
          <div className='absolute top-0 right-0 w-32 h-32 bg-primary-fixed rounded-full blur-3xl opacity-20 -mr-16 -mt-16 pointer-events-none'></div>

          <div className='text-center mb-6 relative z-10'>
            <div className='flex justify-center mb-2'>
              <img
                src={VoetbalVlaanderenLogo}
                alt='Voetbal Vlaanderen'
                className='h-16 w-auto object-contain'
              />
            </div>
            <h1 className='font-display text-display mb-2 text-primary'>
              {title}
            </h1>
            <p className='font-body text-body text-on-surface-variant'>
              {description}
            </p>
          </div>

          <div className='relative z-10'>{children}</div>
        </div>
      </main>
    </div>
  );
}
