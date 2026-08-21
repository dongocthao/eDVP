import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-ocean-700 text-white hover:bg-ocean-800 shadow-sm',
        default: 'bg-ocean-700 text-white hover:bg-ocean-800 shadow-sm',
        secondary: 'bg-bg-panel text-text-main border border-border-base hover:bg-bg-strip',
        ghost: 'text-text-main hover:bg-bg-strip',
        outline: 'border border-border-base bg-transparent hover:bg-bg-strip text-text-main',
        danger: 'bg-danger text-white hover:opacity-90',
        destructive: 'bg-danger text-white hover:opacity-90',
        link: 'h-auto p-0 text-ocean-700 underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4',
        sm: 'h-8 px-3 text-base',
        md: 'h-8 px-3.5 text-md',
        lg: 'h-9 rounded-md px-6 text-xl',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
