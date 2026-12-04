type Props = {
    stock: number | null;
    lowStockThreshold: number;
  };
  
  export default function StockStatus({
    stock,
    lowStockThreshold,
  }: Props) {
    let message: string;
    let textColor: string;
    let dotColor: string;
  
    if (stock === null) {
      message = 'Select a size to check availability';
      textColor = 'text-gray-500';
      dotColor = 'bg-gray-400';
    } else if (stock <= 0) {
      message = 'Out of Stock';
      textColor = 'text-red-700';
      dotColor = 'bg-red-600';
    } else if (stock <= lowStockThreshold) {
      message = `Only ${stock} left in stock`;
      textColor = 'text-amber-700';
      dotColor = 'bg-amber-500';
    } else {
      message = 'In Stock';
      textColor = 'text-green-700';
      dotColor = 'bg-green-600';
    }
  
    return (
      <div
        role="status"
        className={`flex items-center gap-2 text-sm font-medium ${textColor}`}
      >
        <span
          aria-hidden="true"
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotColor}`}
        />
  
        <span>{message}</span>
      </div>
    );
  }