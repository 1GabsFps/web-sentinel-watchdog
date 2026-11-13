import React from 'react';

interface ShinyTextProps {
  text: string;
  speed?: number;
  className?: string;
}

export const ShinyText: React.FC<ShinyTextProps> = ({
  text,
  speed = 4,
  className = '',
}) => {
  return (
    <span
      className={`shiny-text text-[#b5b5b5a4] inline-block ${className}`.trim()}
      style={{ animationDuration: `${speed}s` }}
    >
      {text}
    </span>
  );
};
