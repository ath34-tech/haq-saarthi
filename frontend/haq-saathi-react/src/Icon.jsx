export default function Icon({ name }) {
  return <span className="icon" data-icon={name} aria-hidden="true" style={{ '--icon-url': `url(${import.meta.env.BASE_URL}lucide/${name}.svg)` }} />
}
