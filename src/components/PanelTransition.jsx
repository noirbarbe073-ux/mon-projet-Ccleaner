import { AnimatePresence, motion } from 'framer-motion';

const VARIANTS = {
  initial: { opacity: 0, x: 16, scale: 0.987 },
  animate: { opacity: 1, x: 0, scale: 1 },
  exit: { opacity: 0, x: -16, scale: 0.987 },
};

const SPRING = { type: 'spring', stiffness: 340, damping: 32, mass: 0.8 };

export default function PanelTransition(props) {
  const { panelKey, children, className = '' } = props;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={panelKey}
        variants={VARIANTS}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={SPRING}
        className={className}
        style={{ width: '100%', height: '100%', pointerEvents: 'auto' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
