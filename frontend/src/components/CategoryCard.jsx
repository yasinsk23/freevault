import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

import { pluralize } from "../utils";
import { CategoryIcon } from "./CategoryIcon";

export default function CategoryCard({ category }) {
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
        <span>{pluralize(category.application_count ?? category.count ?? 0, "app")}</span>
        <span className="category-arrow" aria-hidden="true">
          <ArrowUpRight size={15} />
        </span>
      </div>
    </Link>
  );
}
