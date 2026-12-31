import Link from "next/link";
import { logout } from "./actions";
export const Nav = ({ inside = true }: { inside?: boolean }) => (
  <header className="nav"><Link href={inside ? "/dashboard" : "/"} className="logo">Aaoge?</Link>
    {inside ? <nav><Link href="/dashboard">Parties</Link><Link href="/connect">Connect Claude</Link><form action={logout}><button className="link">Log out</button></form></nav>
            : <nav><Link href="/login">Log in</Link></nav>}
  </header>
);
