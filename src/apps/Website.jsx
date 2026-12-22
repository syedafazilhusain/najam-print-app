import React from 'react';
import InstallApp from '../components/InstallApp';

const onPhone = /Android|iPhone|iPad|iPod/.test(navigator.userAgent);

/* The website has one job: get the app onto the phone. Everything else is inside the app. */
export default function Website() {
  return (
    <main className="safe-t safe-b flex min-h-[100dvh] flex-col items-center justify-center bg-brand px-6 text-center text-white">
      <img src="./art/printu-hi.webp" alt="" className="h-auto w-[230px] md:w-[280px]" />
      <p className="mt-6 text-[19px] font-semibold">Najam Print</p>
      <h1 className="mt-1 text-[42px] leading-[1.08] md:text-[58px]">Send it.<br />We print it.</h1>
      {onPhone ? (
        <div className="mt-9 w-full max-w-[340px]"><InstallApp only className="btn min-h-[62px] w-full bg-sun text-[19px] text-letter" /></div>
      ) : (
        <div className="mt-9">
          <img src="./art/qr.svg" alt="QR code for najamprint.github.io" className="mx-auto h-[190px] w-[190px] rounded-[24px] bg-white p-4" />
          <p className="mt-4 text-[17px]">Scan this with your phone to download the app.</p>
        </div>
      )}
    </main>
  );
}
