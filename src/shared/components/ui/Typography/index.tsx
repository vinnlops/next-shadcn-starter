import React, { type JSX } from "react";
import type { VariantProps } from "class-variance-authority";

import { cn } from "cn";
import { typographyVariants } from "./typographyVariants";

type TypographyVariant = NonNullable<VariantProps<typeof typographyVariants>["variant"]>;

const variantElementMap: Record<
  TypographyVariant,
  keyof JSX.IntrinsicElements
> = {
  hero: "h1",
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  h5: "h5",
  h6: "h6",
  p: "p",
  blockquote: "blockquote",
  code: "code",
  lead: "p",
  large: "div",
  small: "small",
  muted: "p",
  tiny: "span",
  error: "span",
  overline: "span",
};

type TypographyProps = React.HTMLAttributes<HTMLElement> &
  VariantProps<typeof typographyVariants>;

const Typography = ({
  variant = "p",
  children,
  className,
  ...props
}: TypographyProps) => {
  const Element = variantElementMap[variant ?? "p"];

  return React.createElement(
    Element,
    {
      className: cn(typographyVariants({ variant }), className),
      ...props,
    },
    children,
  );
};

export { Typography, type TypographyProps, type TypographyVariant };
export default Typography;
