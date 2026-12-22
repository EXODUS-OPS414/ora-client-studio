import { Link } from "@tanstack/react-router";
import { DiagArrow } from "./Arrow";

export function ServiceColumn({ service, image }) {
  const [first, ...rest] = service.name.split(" ");
  return (
    <article className="flex min-w-0 flex-col">
      <Link to={service.to} className="group block focus-visible:outline-offset-4">
        <div className="overflow-hidden bg-pub-plane">
          <img src={image.src} alt={image.alt} width="766" height="1024"
            className="h-[73vw] w-full object-cover object-[50%_59%] motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.025] md:h-[clamp(300px,30vw,590px)]" />
        </div>
        <h2 className="mt-5 flex items-center justify-between gap-3 font-ora-display text-[clamp(2.1rem,3.9vw,4rem)] leading-none tracking-[-0.04em]">
          <span>{first} <em>{rest.join(" ")}</em></span>
          <DiagArrow className="h-5 w-5 shrink-0" />
        </h2>
      </Link>
      <p className="pub-lead mb-5 mt-3">{service.lead}</p>
      <ul className="mt-auto flex flex-wrap gap-x-3 gap-y-1 border-t border-pub-line pt-4 text-[13px] text-pub-muted">
        {service.examples.map((example) => (
          <li key={example} className="before:mr-3 before:content-['·'] first:before:hidden">{example}</li>
        ))}
      </ul>
    </article>
  );
}
