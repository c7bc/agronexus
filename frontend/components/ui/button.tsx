import * as React from "react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg";
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = "", variant = "default", size = "default", ...props }, ref) => {
    const baseClasses = "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none";
    
    const variantClasses = {
      default: "bg-primary text-primary-foreground hover:bg-primary/90",
      outline: "border border-input hover:bg-accent hover:text-accent-foreground", 
      ghost: "hover:bg-accent hover:text-accent-foreground",
    };
    
    const sizeClasses = {
      default: "h-10 py-2 px-4",
      sm: "h-9 px-3 rounded-md",
      lg: "h-11 px-8 rounded-md",
    };
    
    const combinedClasses = `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`;
    
    return (
      <button
        className={combinedClasses}
        ref={ref}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

export { Button };
export default Button;

// Legacy ContactButton component for backwards compatibility
export function ContactButton() {
    return (
        <div className="relative">
            {/* Botão principal com gradiente */}
            <button className="w-44 h-11 bg-gradient-to-br from-green-500 to-lime-500 rounded-3xl shadow-[0px_4px_20px_0px_rgba(115,205,0,0.10)] text-white text-sm font-medium hover:shadow-[0px_6px_25px_0px_rgba(115,205,0,0.15)] transition-all duration-200 relative z-10">
                Contato
            </button>
            
            {/* Elemento decorativo atrás */}
            <div className="absolute top-2 left-4 w-40 h-14 bg-neutral-600 rounded-bl-3xl rounded-br-3xl -z-10" />
            
            {/* Texto adicional */}
            <div className="absolute top-8 left-8 text-white text-xs font-normal">
                Precisa de ajuda?
            </div>
        </div>
    );
}