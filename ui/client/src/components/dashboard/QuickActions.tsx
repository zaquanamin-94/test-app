import { Link } from "wouter";

const actions = [
  {
    name: "New Project",
    icon: "add",
    bgColor: "bg-blue-50 dark:bg-blue-900",
    textColor: "text-blue-500 dark:text-blue-300",
    path: "/projects/new"
  },
  {
    name: "Manage Taxonomies",
    icon: "category",
    bgColor: "bg-purple-50 dark:bg-purple-900",
    textColor: "text-purple-500 dark:text-purple-300",
    path: "/taxonomy-management"
  },
  {
    name: "Annotate Data",
    icon: "edit_note",
    bgColor: "bg-green-50 dark:bg-green-900",
    textColor: "text-green-500 dark:text-green-300",
    path: "/annotation"
  },
  {
    name: "Upload Data",
    icon: "file_upload",
    bgColor: "bg-orange-50 dark:bg-orange-900",
    textColor: "text-orange-500 dark:text-orange-300",
    path: "/data-storage"
  },
  {
    name: "More Actions",
    icon: "more_horiz",
    bgColor: "bg-neutral-200 dark:bg-neutral-700",
    textColor: "text-neutral-500 dark:text-neutral-300",
    path: "/settings"
  }
];

export default function QuickActions() {
  return (
    <div className="bg-white dark:bg-neutral-800 rounded-lg shadow">
      <div className="p-5 border-b border-neutral-100 dark:border-neutral-700">
        <h2 className="text-lg font-semibold dark:text-white">Quick Actions</h2>
      </div>
      <div className="p-5 grid grid-cols-2 md:grid-cols-3 gap-4">
        {actions.map((action, index) => (
          <Link
            key={index}
            href={action.path}
            className="flex flex-col items-center p-4 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
          >
            <div className={`w-12 h-12 rounded-full ${action.bgColor} flex items-center justify-center mb-2`}>
              <span className={`material-icons ${action.textColor}`}>{action.icon}</span>
            </div>
            <span className="text-sm font-medium text-center dark:text-neutral-300">{action.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
