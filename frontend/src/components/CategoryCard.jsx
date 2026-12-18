import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

import { pluralize } from "../utils";
import AppMark from "./AppMark";
import { CategoryIcon } from "./CategoryIcon";

export default function CategoryCard({ category }) {
  const topApps = (category.top_apps || []).slice(0, 5);
  return (
    <Link
      to={`/explore?category=${encodeURIComponent(category.slug)}`}
      className="category-card"
      style={{ "--accent": category.accent }}
    >
      <div className="category-icon-wrap">
        <CategoryIcon name={category.icon} size={22} />
      </div>
      <div className="category-card-copy">
        <h3>{category.name}</h3>
        <p>{category.description}</p>
      </div>
      <div className="category-card-foot">
        <span className="category-card-count">
          {pluralize(category.application_count ?? category.count ?? 0, "app")}
        </span>
        {topApps.length > 0 && (
          <span className="category-app-logos" aria-hidden="true">
            {topApps.map((app) => (
              <AppMark key={app.slug || app.id} app={app} size="xs" />
            ))}
          </span>
        )}
        <span className="category-arrow" aria-hidden="true">
          <ArrowUpRight size={15} />
        </span>
      </div>
    </Link>
  );
}
