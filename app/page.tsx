import Link from "next/link";
import { Nav } from "./nav";
export default function Home() {
  return <><Nav inside={false} /><main className="hero">
    <h1>Who's coming, and who has paid?</h1>
    <p className="lead">Tell Claude about your party. Aaoge gives you one link for the group, then counts the replies, the food and the money.</p>
    <Link className="btn" href="/login?new=1">Plan a party</Link>
    <div className="talk"><p className="said">New Year party at my place, 9 pm, 20 people, ₹500 each. Ask veg or non-veg.</p>
      <p className="got"><b>14 coming</b> 9 veg, 5 non-veg<br />₹4,500 received, ₹2,500 pending</p><small>Example</small></div>
  </main></>;
}
