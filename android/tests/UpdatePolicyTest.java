package com.jamebouquets.app;
public final class UpdatePolicyTest {
    private static void expect(String a,String b,UpdatePolicy.Kind k){
        if(UpdatePolicy.classify(a,b)!=k)throw new AssertionError(a+" -> "+b+" expected "+k);
    }
    public static void main(String[] args){
        expect("1.3","v1.4",UpdatePolicy.Kind.REQUIRED);
        expect("1.9","2.0",UpdatePolicy.Kind.REQUIRED);
        expect("1.3","1.3.1",UpdatePolicy.Kind.OPTIONAL);
        expect("1.3.1","1.3.2",UpdatePolicy.Kind.OPTIONAL);
        expect("1.3.9","1.4.0",UpdatePolicy.Kind.REQUIRED);
        expect("1.3.2","1.3.1",UpdatePolicy.Kind.NONE);
        expect("1.3","1.3.0",UpdatePolicy.Kind.NONE);
        expect("1.10","1.9.9",UpdatePolicy.Kind.NONE);
        expect("1.3","1.4-beta",UpdatePolicy.Kind.NONE);
        expect("1.3","",UpdatePolicy.Kind.NONE);
        System.out.println("Update policy tests passed");
    }
}
