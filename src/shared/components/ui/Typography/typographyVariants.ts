import { cva } from "class-variance-authority";

export const typographyVariants = cva("", {
    variants: {
        variant: {
            hero: "text-5xl font-bold tracking-tight lg:text-6xl",
            h1: "scroll-m-20 text-4xl font-bold tracking-tight",
            h2: "scroll-m-20 text-3xl font-semibold tracking-tight",
            h3: "scroll-m-20 text-2xl font-semibold tracking-tight",
            h4: "scroll-m-20 text-xl font-semibold tracking-tight",
            h5: "text-lg font-semibold",
            h6: "text-base font-semibold",

            p: "text-base leading-relaxed",
            blockquote: "border-l-2 border-border pl-6 italic",
            code: "relative rounded bg-muted px-1.5 py-0.5 font-mono text-sm font-medium",
            lead: "text-xl text-muted-foreground",
            large: "text-lg font-semibold",
            small: "text-sm font-medium leading-normal",
            muted: "text-sm text-muted-foreground",
            tiny: "text-xs leading-normal text-muted-foreground",
            error: "text-sm text-destructive",
            overline: "text-xs font-medium uppercase tracking-wider text-muted-foreground",
        },
    },
    defaultVariants: {
        variant: "p",
    },
});