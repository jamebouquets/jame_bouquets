package com.jamebouquets.app;

import java.util.regex.Pattern;
import java.util.regex.Matcher;

final class UpdatePolicy {
    enum Kind { NONE, OPTIONAL, REQUIRED }
    private static final Pattern VERSION = Pattern.compile("^[vV]?([0-9]{1,6})\\.([0-9]{1,6})(?:\\.([0-9]{1,6}))?$");
    static int[] parse(String value) {
        if(value==null)return null;
        Matcher m=VERSION.matcher(value);
        if(!m.matches())return null;
        return new int[]{Integer.parseInt(m.group(1)),Integer.parseInt(m.group(2)),m.group(3)==null?0:Integer.parseInt(m.group(3))};
    }
    static Kind classify(String installed,String available) {
        int[] a=parse(installed), b=parse(available);
        if(a==null||b==null)return Kind.NONE;
        for(int i=0;i<3;i++){
            if(b[i]<a[i])return Kind.NONE;
            if(b[i]>a[i])return i<2?Kind.REQUIRED:Kind.OPTIONAL;
        }
        return Kind.NONE;
    }
    static String normalized(String value) {
        int[] v=parse(value);
        if(v==null)return null;
        return v[0]+"."+v[1]+(v[2]==0?"":"."+v[2]);
    }
}
