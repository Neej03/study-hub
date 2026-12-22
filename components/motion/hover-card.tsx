"use client";

import { motion } from "motion/react";

type HoverCardProps = {
  className?: string;
  children: React.ReactNode;
};

export function HoverCard({ className, children }: HoverCardProps) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
