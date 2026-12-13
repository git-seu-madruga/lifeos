package app.lifeos.capture;

import java.util.Locale;

final class CaptureAmount {
    private static final Locale BR=new Locale("pt","BR");
    static long cents(String input){
        String digits=input.replaceAll("[^0-9]","").replaceFirst("^0+","");
        if(digits.isEmpty())return 0;
        if(digits.length()>13)return Long.MAX_VALUE;
        return Long.parseLong(digits);
    }
    static String format(long cents){
        return cents==0?"":String.format(BR,"%,d,%02d",cents/100,cents%100);
    }
}
