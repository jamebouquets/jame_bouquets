import { useState, type ImgHTMLAttributes } from 'react';
import { productImageUrl, productImageSrcSet } from '../../shared/productImages';
type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet'> & { src: string; widthHint: number; widths?: number[] };
export default function OptimizedProductImage({ src, widthHint, widths, onError, ...props }: Props) {
  const [failedSource, setFailedSource] = useState('');
  const optimized = productImageUrl(src, widthHint);
  const fallback = failedSource === src;
  return <img {...props} src={fallback ? src : optimized}
    srcSet={!fallback && widths ? productImageSrcSet(src, widths) : undefined}
    onError={event => {
      if (!fallback && optimized !== src) setFailedSource(src);
      else onError?.(event);
    }}/>;
}
