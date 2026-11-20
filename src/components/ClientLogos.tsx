import Image from "next/image";

const logos = [
  {
    src: "/images/clienti/Alexander-Mcqueen-logo-copia.jpg",
    name: "Alexander McQueen",
    href: "https://www.alexandermcqueen.com",
  },
  {
    src: "/images/clienti/Off-White-logo-copia.jpg",
    name: "Off-White",
    href: "https://www.off---white.com",
  },
  {
    src: "/images/clienti/Akris-logo-copia.jpg",
    name: "Akris",
    href: "https://akris.com",
  },
  {
    src: "/images/clienti/Slowear-logo-copia.jpg",
    name: "Slowear",
    href: "https://www.slowear.com",
  },
  {
    src: "/images/clienti/Palm-Angels-logo-copia.jpg",
    name: "Palm Angels",
    href: "https://www.palmangels.com",
  },
  {
    src: "/images/clienti/CALZEDONIA-black-copia.jpg",
    name: "Calzedonia",
    href: "https://www.calzedonia.com",
  },
  {
    src: "/images/clienti/Falconeri.jpg",
    name: "Falconeri",
    href: "https://www.falconeri.com",
  },
  {
    src: "/images/clienti/Engels-Volkers-logo-copia.jpg",
    name: "Engel & Völkers",
    href: "https://www.engelvoelkers.com",
  },
  {
    src: "/images/clienti/Castelfalfi-resort-logo-copia.jpg",
    name: "Castelfalfi Resort",
    href: "https://www.castelfalfi.com",
  },
  {
    src: "/images/clienti/Officine-Bocelli-logo-copia.jpg",
    name: "Officine Bocelli",
    href: "https://www.officinebocelli.com",
  },
  {
    src: "/images/clienti/IAMFA-logo.jpg",
    name: "IAMFA",
    href: "https://www.iamfa.org",
  },
  {
    src: "/images/clienti/IOLC-logo.jpg",
    name: "IOLC",
    href: "https://www.oncologyleadership.org",
  },
  {
    src: "/images/clienti/The-Hoxton-logo.jpg",
    name: "The Hoxton Florence",
    href: "https://thehoxton.com/italy/florence/the-hoxton-florence/",
  },
  {
    src: "/images/clienti/Tuscany-Forever-logo.jpg",
    name: "Tuscany Forever",
    href: "https://tuscanyforever.it",
  },
  {
    src: "/images/clienti/FPM-Milano-logo.jpg",
    name: "FPM Milano",
    href: "https://www.fpm.it",
  },
];

export function ClientLogos() {
  return (
    <div className="grid grid-cols-3 items-center gap-6 sm:grid-cols-5">
      {logos.map((logo) => (
        <a
          key={logo.src}
          href={logo.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={logo.name}
          className="group flex flex-col items-center"
        >
          <div className="relative mx-auto h-16 w-full max-w-[120px]">
            <Image
              src={logo.src}
              alt={logo.name}
              fill
              sizes="120px"
              className="object-contain opacity-70 transition-opacity group-hover:opacity-100 dark:invert"
            />
          </div>
          <span className="mt-1.5 text-center text-[11px] font-medium tracking-[0.12em] uppercase text-muted opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            {logo.name}
          </span>
        </a>
      ))}
    </div>
  );
}
